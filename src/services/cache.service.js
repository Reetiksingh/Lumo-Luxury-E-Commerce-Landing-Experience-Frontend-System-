const env = require("../config/env");
const logger = require("../config/logger");
const { redis } = require("../config/redis");

class CacheService {
  constructor() {
    this.namespaceVersionKey = "cache:products:version";
  }

  async getProductCacheVersion() {
    const version = await redis.get(this.namespaceVersionKey);

    if (!version) {
      await redis.set(this.namespaceVersionKey, "1");
      return "1";
    }

    return version;
  }

  buildKey(version, prefix, payload) {
    return `products:v${version}:${prefix}:${JSON.stringify(payload)}`;
  }

  async rememberProductQuery(prefix, payload, resolver) {
    // Product browse/search is usually the hottest read path in retail. At 10,000
    // concurrent users this Redis layer protects MongoDB from thousands of repeated
    // identical queries and keeps p95 response times predictable.
    const version = await this.getProductCacheVersion();
    const cacheKey = this.buildKey(version, prefix, payload);

    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const fresh = await resolver();
    await redis.setex(cacheKey, env.PRODUCT_CACHE_TTL_SECONDS, JSON.stringify(fresh));
    return fresh;
  }

  async invalidateProductQueries() {
    // We intentionally use a versioned namespace instead of deleting keys one-by-one.
    // On every product write, we bump the version once. All existing list/search keys
    // become stale immediately without an expensive Redis key scan.
    const nextVersion = await redis.incr(this.namespaceVersionKey);
    logger.info({ nextVersion }, "Product cache namespace invalidated");
  }
}

module.exports = new CacheService();
