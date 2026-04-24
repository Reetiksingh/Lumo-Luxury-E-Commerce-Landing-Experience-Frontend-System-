const logger = require("../config/logger");
const { redis } = require("../config/redis");
const ApiError = require("./api-error.util");
const { randomId } = require("./hash.util");

const releaseLockScript = `
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
  else
    return 0
  end
`;

async function withRedisLock(lockKey, ttlMs, handler) {
  const token = randomId();
  const acquired = await redis.set(lockKey, token, "PX", ttlMs, "NX");

  if (!acquired) {
    throw new ApiError(
      409,
      "REQUEST_ALREADY_IN_PROGRESS",
      "A request with the same idempotency key is already being processed."
    );
  }

  try {
    return await handler();
  } finally {
    try {
      await redis.eval(releaseLockScript, 1, lockKey, token);
    } catch (error) {
      logger.warn({ error, lockKey }, "Unable to release Redis lock cleanly");
    }
  }
}

module.exports = {
  withRedisLock
};
