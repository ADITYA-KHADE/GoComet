const Flight = require("../models/Flight");
const { redis } = require("../config/redis");
const { env } = require("../config/env");
const { logger } = require("../config/logger");
const { AppError } = require("../utils/errors");
const { trackCacheHit, trackCacheMiss } = require("../utils/metrics");

function normalizeAirport(s) {
  return String(s || "").trim().toUpperCase();
}

function parseDepartureDateOrThrow(departureDate) {
  if (!departureDate || typeof departureDate !== "string") {
    throw new AppError("departure_date is required (YYYY-MM-DD)", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }

  const start = new Date(`${departureDate}T00:00:00.000Z`);
  const end = new Date(`${departureDate}T23:59:59.999Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError("departure_date must be YYYY-MM-DD", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }
  return { start, end };
}

async function findDirectFlights({ origin, destination, start, end }) {
  return Flight.find({
    origin,
    destination,
    departure_datetime: { $gte: start, $lte: end },
  })
    .sort({ departure_datetime: 1 })
    .lean();
}

async function findOneStopRoute({ origin, destination, start, end }) {
  const endNextDay = new Date(end.getTime() + 24 * 60 * 60 * 1000);

  const firstLegs = await Flight.find({
    origin,
    departure_datetime: { $gte: start, $lte: end },
  })
    .sort({ departure_datetime: 1 })
    .limit(60)
    .lean();

  for (const leg1 of firstLegs) {
    const leg2 = await Flight.findOne({
      origin: leg1.destination,
      destination,
      departure_datetime: { $gte: new Date(leg1.arrival_datetime), $lte: endNextDay },
    })
      .sort({ departure_datetime: 1 })
      .lean();

    if (leg2) {
      return { legs: [leg1, leg2] };
    }
  }

  return null;
}

async function getRoutes({ origin, destination, departure_date }) {
  const o = normalizeAirport(origin);
  const d = normalizeAirport(destination);
  if (!o || !d) {
    throw new AppError("origin and destination are required", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }
  if (o === d) {
    throw new AppError("origin and destination must be different", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }

  const { start, end } = parseDepartureDateOrThrow(departure_date);
  const cacheKey = `routes:${o}:${d}:${departure_date}`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      trackCacheHit();
      return JSON.parse(cached);
    }
    trackCacheMiss();
  } catch (err) {
    logger.warn("routes_cache_get_failed", { cacheKey, err });
    trackCacheMiss();
  }

  const [direct, oneStop] = await Promise.all([
    findDirectFlights({ origin: o, destination: d, start, end }),
    findOneStopRoute({ origin: o, destination: d, start, end }),
  ]);

  const response = {
    origin: o,
    destination: d,
    departure_date,
    direct_flights: direct,
    one_stop_route: oneStop,
  };

  try {
    await redis.set(cacheKey, JSON.stringify(response), "EX", env.ROUTES_CACHE_TTL_SECONDS);
  } catch (err) {
    logger.warn("routes_cache_set_failed", { cacheKey, err });
  }

  return response;
}

module.exports = { getRoutes };

