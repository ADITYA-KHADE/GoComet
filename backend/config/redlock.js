const Redlock = require("redlock").default;
const { env } = require("./env");
const { redis } = require("./redis");
const { logger } = require("./logger");

let redlock = null;

try {
  redlock = new Redlock([redis], {
    driftFactor: 0.01,
    retryCount: 5,
    retryDelay: 200,
    retryJitter: 200,
  });

  redlock.on("error", (err) => {
    logger.warn("redlock_error", { err });
  });
} catch (err) {
  logger.warn("redlock_init_failed", { err: err.message });
}

async function withLock(resource, fn, ttlMs = env.LOCK_TTL_MS) {
  if (!redlock || redis.status !== "ready") {
    logger.warn("executing_without_lock", {
      resource,
      reason: "redis_unavailable",
    });
    return await fn();
  }

  const lock = await redlock.acquire([resource], ttlMs);
  try {
    return await fn();
  } finally {
    try {
      await lock.release();
    } catch (err) {
      logger.warn("lock_release_failed", { resource, err });
    }
  }
}

module.exports = { redlock, withLock };
