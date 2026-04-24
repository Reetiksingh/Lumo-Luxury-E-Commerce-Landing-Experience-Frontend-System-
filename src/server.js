const http = require("http");
const createApp = require("./app");
const env = require("./config/env");
const logger = require("./config/logger");
const { connectDatabase, disconnectDatabase } = require("./config/database");
const { connectRedis, disconnectRedis } = require("./config/redis");

async function bootstrap() {
  await connectDatabase();
  await connectRedis();

  const app = createApp();
  const server = http.createServer(app);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "API server listening");
  });

  const gracefulShutdown = async (signal) => {
    logger.info({ signal }, "Graceful shutdown started");

    server.close(async () => {
      await disconnectRedis();
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", gracefulShutdown);
  process.on("SIGTERM", gracefulShutdown);
}

bootstrap().catch((error) => {
  logger.error({ error }, "Failed to start API server");
  process.exit(1);
});
