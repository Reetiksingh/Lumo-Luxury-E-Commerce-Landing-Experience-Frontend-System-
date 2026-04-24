const { Queue } = require("bullmq");
const { createBullMQConnection } = require("../config/redis");

const defaultJobOptions = {
  attempts: 5,
  backoff: {
    type: "exponential",
    delay: 1000
  },
  removeOnComplete: 1000,
  removeOnFail: 5000
};

const orderQueue = new Queue("order-processing", {
  connection: createBullMQConnection(),
  defaultJobOptions
});

const emailQueue = new Queue("email", {
  connection: createBullMQConnection(),
  defaultJobOptions
});

const eventQueue = new Queue("event-log", {
  connection: createBullMQConnection(),
  defaultJobOptions
});

module.exports = {
  orderQueue,
  emailQueue,
  eventQueue
};
