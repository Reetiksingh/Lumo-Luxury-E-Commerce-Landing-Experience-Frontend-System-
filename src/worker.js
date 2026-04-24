const logger = require("./config/logger");
const { connectDatabase, disconnectDatabase } = require("./config/database");
const { connectRedis, disconnectRedis } = require("./config/redis");
const { startWorkers } = require("./jobs");

async function bootstrapWorker() {
  await connectDatabase();
  await connectRedis();

  const workers = startWorkers();
  logger.info({ workers: workers.length }, "BullMQ workers started");

  const gracefulShutdown = async (signal) => {
    logger.info({ signal }, "Worker shutdown started");
    await Promise.all(workers.map((worker) => worker.close()));
    await disconnectRedis();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on("SIGINT", gracefulShutdown);
  process.on("SIGTERM", gracefulShutdown);
}

bootstrapWorker().catch((error) => {
  logger.error({ error }, "Failed to start workers");
  process.exit(1);
});
