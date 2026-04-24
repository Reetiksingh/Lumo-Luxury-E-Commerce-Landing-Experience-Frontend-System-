const mongoose = require("mongoose");
const env = require("../config/env");
const logger = require("../config/logger");
const ApiError = require("../utils/api-error.util");
const { sha256 } = require("../utils/hash.util");
const { withRedisLock } = require("../utils/distributed-lock.util");
const { buildPaginationMeta } = require("../utils/pagination.util");
const cartRepository = require("../repositories/cart.repository");
const orderRepository = require("../repositories/order.repository");
const productRepository = require("../repositories/product.repository");
const idempotencyRepository = require("../repositories/idempotency.repository");
const queueService = require("./queue.service");

class OrderService {
  async placeOrder(userId, payload, idempotencyKey) {
    const keyHash = sha256(idempotencyKey);
    const requestFingerprint = sha256(JSON.stringify(payload));
    const lockKey = `lock:orders:${userId}:${keyHash}`;

    // High-traffic safety:
    // 1. Redis lock collapses duplicate in-flight clicks/retries with the same key.
    // 2. MongoDB transaction makes stock decrement + order creation + cart clear atomic.
    // 3. Conditional stock decrements prevent overselling even with concurrent checkouts.
    return withRedisLock(lockKey, env.ORDER_IDEMPOTENCY_LOCK_TTL_MS, async () => {
      const existingRecord = await idempotencyRepository.findByUserAndKeyHash(
        userId,
        keyHash
      );

      if (existingRecord) {
        if (existingRecord.requestFingerprint !== requestFingerprint) {
          throw new ApiError(
            409,
            "IDEMPOTENCY_KEY_REUSED",
            "Idempotency key cannot be reused with a different order payload."
          );
        }

        const previousOrder = await orderRepository.findByIdForUser(
          existingRecord.order,
          userId
        );

        if (previousOrder && previousOrder.status === "PENDING") {
          try {
            await queueService.enqueueOrderProcessing({
              orderId: previousOrder._id.toString(),
              userId: userId.toString()
            });
          } catch (error) {
            logger.warn(
              { error, orderId: previousOrder._id.toString() },
              "Unable to re-enqueue pending order during idempotent replay"
            );
          }
        }

        return {
          order: previousOrder,
          replayed: true
        };
      }

      const session = await mongoose.startSession();
      let createdOrder;

      try {
        await session.withTransaction(async () => {
          const cart = await cartRepository.findByUserIdPopulated(userId, { session });

          if (!cart || cart.items.length === 0) {
            throw new ApiError(400, "CART_EMPTY", "Cart is empty.");
          }

          const orderItems = [];
          let subtotal = 0;

          for (const cartItem of cart.items) {
            if (!cartItem.product || !cartItem.product.isActive) {
              throw new ApiError(
                409,
                "PRODUCT_UNAVAILABLE",
                "One or more cart items are no longer available."
              );
            }

            const stockWrite = await productRepository.decrementStockIfAvailable(
              cartItem.product._id,
              cartItem.quantity,
              session
            );

            if (stockWrite.modifiedCount !== 1) {
              throw new ApiError(
                409,
                "INSUFFICIENT_STOCK",
                `Insufficient stock for ${cartItem.product.title}.`
              );
            }

            const lineTotal = cartItem.product.price * cartItem.quantity;
            subtotal += lineTotal;

            orderItems.push({
              product: cartItem.product._id,
              titleSnapshot: cartItem.product.title,
              slugSnapshot: cartItem.product.slug,
              quantity: cartItem.quantity,
              unitPrice: cartItem.product.price,
              lineTotal
            });
          }

          createdOrder = await orderRepository.create(
            {
              user: userId,
              items: orderItems,
              subtotal,
              total: subtotal,
              status: "PENDING",
              shippingAddress: payload.shippingAddress,
              paymentMethod: payload.paymentMethod
            },
            { session }
          );

          await cartRepository.clearCart(userId, { session });

          await idempotencyRepository.create(
            {
              user: userId,
              keyHash,
              order: createdOrder._id,
              requestFingerprint,
              responseSnapshot: {
                orderId: createdOrder._id.toString()
              }
            },
            { session }
          );
        });
      } finally {
        await session.endSession();
      }

      await queueService.enqueueOrderProcessing({
        orderId: createdOrder._id.toString(),
        userId: userId.toString()
      });

      return {
        order: await orderRepository.findByIdForUser(createdOrder._id, userId),
        replayed: false
      };
    });
  }

  async getOrderForUser(userId, orderId) {
    const order = await orderRepository.findByIdForUser(orderId, userId);

    if (!order) {
      throw new ApiError(404, "ORDER_NOT_FOUND", "Order not found.");
    }

    return order;
  }

  async listUserOrders(userId, query) {
    const result = await orderRepository.findUserOrders(userId, query);

    return {
      items: result.items,
      meta: buildPaginationMeta({
        page: result.pagination.page,
        limit: result.pagination.limit,
        total: result.total
      })
    };
  }

  async listAllOrders(query) {
    const result = await orderRepository.findAll(query);

    return {
      items: result.items,
      meta: buildPaginationMeta({
        page: result.pagination.page,
        limit: result.pagination.limit,
        total: result.total
      })
    };
  }
}

module.exports = new OrderService();
