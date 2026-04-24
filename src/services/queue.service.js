const { orderQueue, emailQueue, eventQueue } = require("../jobs/queues");

class QueueService {
  async enqueueOrderProcessing(payload) {
    // Queues keep the synchronous API path short. Under heavy traffic the server
    // only has to persist the order and enqueue work, instead of waiting on slower
    // confirmation/email/logging side effects for every checkout request.
    return orderQueue.add("order.process", payload, {
      jobId: `order:${payload.orderId}`
    });
  }

  async enqueueEmail(payload) {
    return emailQueue.add("email.send", payload, {
      jobId: `email:${payload.orderId}`
    });
  }

  async enqueueEventLog(payload) {
    return eventQueue.add("event.log", payload, {
      jobId: `event:${payload.eventType}:${payload.orderId || Date.now()}`
    });
  }
}

module.exports = new QueueService();
