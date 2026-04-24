const { Worker } = require("bullmq");
const logger = require("../config/logger");
const { createBullMQConnection } = require("../config/redis");

function createEmailWorker() {
  const worker = new Worker(
    "email",
    async (job) => {
      // Mock email sending. In production this would call SES, SendGrid, etc.
      logger.info({ jobId: job.id, payload: job.data }, "Mock confirmation email sent");
      return { delivered: true };
    },
    {
      connection: createBullMQConnection()
    }
  );

  worker.on("failed", (job, error) => {
    logger.error({ jobId: job?.id, queue: "email", error }, "Email job failed");
  });

  return worker;
}

module.exports = createEmailWorker;
