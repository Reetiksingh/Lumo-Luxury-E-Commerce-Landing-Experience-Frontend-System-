const { Worker } = require("bullmq");
const env = require("../config/env");
const logger = require("../config/logger");
const { createBullMQConnection } = require("../config/redis");
const orderRepository = require("../repositories/order.repository");
const queueService = require("../services/queue.service");

function createOrderWorker() {
  const worker = new Worker(
    "order-processing",
    async (job) => {
      const { orderId, userId } = job.data;

      try {
        const order = await orderRepository.findById(orderId);

        if (!order) {
          logger.warn({ orderId }, "Order processing skipped because order no longer exists");
          return;
        }

        if (order.status !== "PENDING") {
          return order.toObject();
        }

        const processingOrder = await orderRepository.updateStatus(orderId, "PROCESSING");

        // The API already committed the order transaction. Everything below can run
        // out-of-band so client latency stays low even when downstream systems are slow.
        const confirmedOrder = await orderRepository.updateStatus(orderId, "CONFIRMED", {
          processedAt: new Date()
        });

        await queueService.enqueueEmail({
          orderId,
          userId,
          eventType: "ORDER_CONFIRMATION"
        });

        await queueService.enqueueEventLog({
          orderId,
          userId,
          eventType: "ORDER_CONFIRMED"
        });

        return {
          previousStatus: processingOrder.status,
          currentStatus: confirmedOrder.status
        };
      } catch (error) {
        await orderRepository.updateStatus(orderId, "FAILED");
        await queueService.enqueueEventLog({
          orderId,
          userId,
          eventType: "ORDER_PROCESSING_FAILED"
        });
        throw error;
      }
    },
    {
      concurrency: env.ORDER_WORKER_CONCURRENCY,
      connection: createBullMQConnection()
    }
  );

  worker.on("completed", (job) => {
    logger.info({ jobId: job.id, queue: "order-processing" }, "Order job completed");
  });

  worker.on("failed", (job, error) => {
    logger.error(
      { jobId: job?.id, queue: "order-processing", error },
      "Order job failed"
    );
  });

  return worker;
}

module.exports = createOrderWorker;
