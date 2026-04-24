const ApiError = require("../utils/api-error.util");
const cartRepository = require("../repositories/cart.repository");
const productRepository = require("../repositories/product.repository");

class CartService {
  async getCart(userId) {
    const cart = await cartRepository.findOrCreateByUserId(userId);
    const populated = await cartRepository.findByUserIdPopulated(userId);
    return this.serializeCart(populated || cart);
  }

  async addItem(userId, payload) {
    const product = await productRepository.findPublicById(payload.productId);

    if (!product) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }

    if (product.stock < payload.quantity) {
      throw new ApiError(409, "INSUFFICIENT_STOCK", "Not enough stock available.");
    }

    const cart = await cartRepository.findOrCreateByUserId(userId);
    const existingItem = cart.items.find(
      (item) => item.product.toString() === payload.productId
    );

    if (existingItem) {
      const requestedQuantity = existingItem.quantity + payload.quantity;

      if (requestedQuantity > product.stock) {
        throw new ApiError(
          409,
          "INSUFFICIENT_STOCK",
          "Requested quantity exceeds available stock."
        );
      }

      existingItem.quantity = requestedQuantity;
    } else {
      cart.items.push({
        product: payload.productId,
        quantity: payload.quantity
      });
    }

    await cartRepository.save(cart);
    return this.getCart(userId);
  }

  async updateItem(userId, productId, quantity) {
    const product = await productRepository.findPublicById(productId);
    if (!product) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }

    if (quantity > product.stock) {
      throw new ApiError(409, "INSUFFICIENT_STOCK", "Not enough stock available.");
    }

    const cart = await cartRepository.findOrCreateByUserId(userId);
    const targetItem = cart.items.find((item) => item.product.toString() === productId);

    if (!targetItem) {
      throw new ApiError(404, "CART_ITEM_NOT_FOUND", "Cart item not found.");
    }

    if (quantity <= 0) {
      cart.items = cart.items.filter((item) => item.product.toString() !== productId);
    } else {
      targetItem.quantity = quantity;
    }

    await cartRepository.save(cart);
    return this.getCart(userId);
  }

  async removeItem(userId, productId) {
    const cart = await cartRepository.findOrCreateByUserId(userId);
    cart.items = cart.items.filter((item) => item.product.toString() !== productId);
    await cartRepository.save(cart);
    return this.getCart(userId);
  }

  async clearCart(userId) {
    await cartRepository.clearCart(userId);
    return this.getCart(userId);
  }

  serializeCart(cart) {
    const items = (cart.items || [])
      .filter((item) => item.product)
      .map((item) => ({
        productId: item.product._id?.toString() || item.product.toString(),
        title: item.product.title,
        slug: item.product.slug,
        price: item.product.price,
        quantity: item.quantity,
        stock: item.product.stock,
        lineTotal: item.product.price * item.quantity
      }));

    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);

    return {
      userId: cart.user?.toString?.() || cart.user,
      items,
      subtotal,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      updatedAt: cart.updatedAt
    };
  }
}

module.exports = new CartService();
