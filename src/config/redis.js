const IORedis = require("ioredis");
const env = require("./env");
const logger = require("./logger");

const redis = new IORedis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 1
});

redis.on("connect", () => {
  logger.info({ cache: "redis" }, "Redis connection established");
});

redis.on("error", (error) => {
  logger.error({ error }, "Redis connection error");
});

function createBullMQConnection() {
  return new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false
  });
}

async function connectRedis() {
  if (redis.status === "ready" || redis.status === "connect") return redis;
  await redis.connect();
  return redis;
}

async function disconnectRedis() {
  if (redis.status === "end") return;
  await redis.quit();
}

module.exports = {
  redis,
  connectRedis,
  disconnectRedis,
  createBullMQConnection
};
