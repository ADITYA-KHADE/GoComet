const Redis = require("ioredis");
const { env } = require("./env");
const { logger } = require("./logger");

// Enable TLS automatically when using rediss:// URLs (Redis Cloud typically uses TLS).
const redisUrl = env.REDIS_URL;
const isTls = redisUrl && redisUrl.startsWith("rediss://");

// Single shared Redis connection for caching + locking.
const redis = new Redis(redisUrl, {
  lazyConnect: true,
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  retryStrategy: () => null, // Disable noisy auto-reconnect loops in dev
  tls: isTls ? { rejectUnauthorized: false } : undefined,
});

redis.on("connect", () => logger.info("redis_connecting"));
redis.on("ready", () => logger.info("redis_ready"));
redis.on("error", (err) => logger.warn("redis_error", { err }));
redis.on("close", () => logger.warn("redis_closed"));

async function connectRedis() {
  if (redis.status === "ready") return;
  await redis.connect();
}

module.exports = { redis, connectRedis };
