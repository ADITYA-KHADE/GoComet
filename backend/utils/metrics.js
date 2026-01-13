const { logger } = require("../config/logger");

const metrics = {
  requests: {
    total: 0,
    byEndpoint: {},
    byStatus: {},
  },
  responseTime: {
    total: 0,
    count: 0,
    min: Infinity,
    max: 0,
  },
  bookings: {
    created: 0,
    departed: 0,
    arrived: 0,
    delivered: 0,
    cancelled: 0,
  },
  cache: {
    hits: 0,
    misses: 0,
  },
  errors: {
    total: 0,
    byCode: {},
  },
  startTime: Date.now(),
};

function trackRequest(method, path, statusCode, responseTime) {
  metrics.requests.total += 1;

  const endpoint = `${method} ${path}`;
  metrics.requests.byEndpoint[endpoint] = (metrics.requests.byEndpoint[endpoint] || 0) + 1;

  const statusGroup = `${Math.floor(statusCode / 100)}xx`;
  metrics.requests.byStatus[statusGroup] = (metrics.requests.byStatus[statusGroup] || 0) + 1;

  if (responseTime) {
    metrics.responseTime.total += responseTime;
    metrics.responseTime.count += 1;
    metrics.responseTime.min = Math.min(metrics.responseTime.min, responseTime);
    metrics.responseTime.max = Math.max(metrics.responseTime.max, responseTime);
  }
}

function trackBookingEvent(eventType) {
  const type = eventType.toLowerCase();
  if (metrics.bookings[type] !== undefined) {
    metrics.bookings[type] += 1;
  }
}

function trackCacheHit() {
  metrics.cache.hits += 1;
}

function trackCacheMiss() {
  metrics.cache.misses += 1;
}

function trackError(code) {
  metrics.errors.total += 1;
  metrics.errors.byCode[code] = (metrics.errors.byCode[code] || 0) + 1;
}

function getMetrics() {
  const uptime = Date.now() - metrics.startTime;
  const avgResponseTime =
    metrics.responseTime.count > 0 ? metrics.responseTime.total / metrics.responseTime.count : 0;

  const cacheTotal = metrics.cache.hits + metrics.cache.misses;
  const cacheHitRate = cacheTotal > 0 ? (metrics.cache.hits / cacheTotal) * 100 : 0;

  return {
    uptime: {
      milliseconds: uptime,
      seconds: Math.floor(uptime / 1000),
      minutes: Math.floor(uptime / 60000),
      hours: Math.floor(uptime / 3600000),
    },
    requests: {
      total: metrics.requests.total,
      byEndpoint: metrics.requests.byEndpoint,
      byStatus: metrics.requests.byStatus,
    },
    responseTime: {
      average: Math.round(avgResponseTime),
      min: metrics.responseTime.min === Infinity ? 0 : metrics.responseTime.min,
      max: metrics.responseTime.max,
      unit: "ms",
    },
    bookings: metrics.bookings,
    cache: {
      hits: metrics.cache.hits,
      misses: metrics.cache.misses,
      hitRate: `${cacheHitRate.toFixed(2)}%`,
    },
    errors: metrics.errors,
  };
}

function resetMetrics() {
  metrics.requests.total = 0;
  metrics.requests.byEndpoint = {};
  metrics.requests.byStatus = {};
  metrics.responseTime.total = 0;
  metrics.responseTime.count = 0;
  metrics.responseTime.min = Infinity;
  metrics.responseTime.max = 0;
  metrics.bookings = {
    created: 0,
    departed: 0,
    arrived: 0,
    delivered: 0,
    cancelled: 0,
  };
  metrics.cache.hits = 0;
  metrics.cache.misses = 0;
  metrics.errors.total = 0;
  metrics.errors.byCode = {};
  metrics.startTime = Date.now();

  logger.info("metrics_reset");
}

module.exports = {
  trackRequest,
  trackBookingEvent,
  trackCacheHit,
  trackCacheMiss,
  trackError,
  getMetrics,
  resetMetrics,
};
