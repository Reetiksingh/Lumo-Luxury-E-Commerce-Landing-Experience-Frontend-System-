const { Worker } = require("bullmq");
const logger = require("../config/logger");
const { createBullMQConnection } = require("../config/redis");

function createEventWorker() {
  const worker = new Worker(
    "event-log",
    async (job) => {
      logger.info({ event: job.data }, "Async event logged");
      return { logged: true };
    },
    {
      connection: createBullMQConnection()
    }
  );

  worker.on("failed", (job, error) => {
    logger.error({ jobId: job?.id, queue: "event-log", error }, "Event log job failed");
  });

  return worker;
}

module.exports = createEventWorker;
