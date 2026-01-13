const { randomBytes } = require("crypto");
const Flight = require("../models/Flight");
const { Booking, BOOKING_STATUS } = require("../models/Booking");
const { BookingEvent, EVENT_TYPE } = require("../models/BookingEvent");
const { withLock } = require("../config/redlock");
const { logger } = require("../config/logger");
const { AppError } = require("../utils/errors");
const { trackBookingEvent } = require("../utils/metrics");

function normalizeAirport(s) {
  return String(s || "").trim().toUpperCase();
}

function assertPositiveInt(name, v) {
  if (!Number.isInteger(v) || v <= 0) {
    throw new AppError(`${name} must be a positive integer`, {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }
}


function makeRefId() {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `BK-${y}${m}${day}-${rand}`;
}

async function generateUniqueRefId({ maxAttempts = 10 } = {}) {
  for (let i = 0; i < maxAttempts; i += 1) {
    const refId = makeRefId();
    const exists = await Booking.exists({ ref_id: refId });
    if (!exists) return refId;
  }
  throw new AppError("Unable to generate unique ref_id", {
    statusCode: 500,
    code: "REF_ID_GENERATION_FAILED",
  });
}

async function createBooking({ origin, destination, pieces, weight_kg, flights = [] }) {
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

  assertPositiveInt("pieces", pieces);
  assertPositiveInt("weight_kg", weight_kg);

  if (!Array.isArray(flights)) {
    throw new AppError("flights must be an array of flight_id (max 2)", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }
  if (flights.length > 2) {
    throw new AppError("flights can have at most 2 entries", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }

  if (flights.length) {
    const found = await Flight.countDocuments({ flight_id: { $in: flights } });
    if (found !== flights.length) {
      throw new AppError("One or more flight_id values are invalid", {
        statusCode: 400,
        code: "VALIDATION_ERROR",
      });
    }
  }

  const refId = await generateUniqueRefId();

  const booking = await Booking.create({
    ref_id: refId,
    origin: o,
    destination: d,
    pieces,
    weight_kg,
    status: BOOKING_STATUS.BOOKED,
    flights,
  });

  await BookingEvent.create({
    booking_ref_id: refId,
    event_type: EVENT_TYPE.BOOKED,
    location: o,
    flight_id: null,
  });

  logger.info("booking_created", { ref_id: refId, origin: o, destination: d });
  trackBookingEvent("created");

  return booking.toObject();
}

async function departBooking(ref_id, { location, flight_id } = {}) {
  const loc = String(location || "").trim();
  if (!loc) {
    throw new AppError("location is required", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }

  if (flight_id) {
    const exists = await Flight.exists({ flight_id });
    if (!exists) {
      throw new AppError("flight_id not found", { statusCode: 400, code: "VALIDATION_ERROR" });
    }
  }

  const resource = `lock:booking:${ref_id}`;
  return withLock(resource, async () => {
    const booking = await Booking.findOne({ ref_id });
    if (!booking) {
      throw new AppError("Booking not found", { statusCode: 404, code: "BOOKING_NOT_FOUND" });
    }
    if (booking.status !== BOOKING_STATUS.BOOKED) {
      throw new AppError(`Invalid transition from ${booking.status} to DEPARTED`, {
        statusCode: 409,
        code: "INVALID_STATE_TRANSITION",
      });
    }

    booking.status = BOOKING_STATUS.DEPARTED;
    if (flight_id) {
      const flights = booking.flights || [];
      if (!flights.includes(flight_id)) {
        if (flights.length >= 2) {
          throw new AppError("Cannot add more than 2 flights to a booking", {
            statusCode: 409,
            code: "FLIGHTS_LIMIT_REACHED",
          });
        }
        booking.flights = [...flights, flight_id];
      }
    }
    await booking.save();

    await BookingEvent.create({
      booking_ref_id: ref_id,
      event_type: EVENT_TYPE.DEPARTED,
      location: loc,
      flight_id: flight_id || null,
    });

    logger.info("booking_departed", { ref_id, location: loc, flight_id: flight_id || null });
    trackBookingEvent("departed");

    return booking.toObject();
  });
}

async function arriveBooking(ref_id, { location } = {}) {
  const loc = String(location || "").trim();
  if (!loc) {
    throw new AppError("location is required", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }

  const resource = `lock:booking:${ref_id}`;
  return withLock(resource, async () => {
    const booking = await Booking.findOne({ ref_id });
    if (!booking) {
      throw new AppError("Booking not found", { statusCode: 404, code: "BOOKING_NOT_FOUND" });
    }
    if (booking.status !== BOOKING_STATUS.DEPARTED) {
      throw new AppError(`Invalid transition from ${booking.status} to ARRIVED`, {
        statusCode: 409,
        code: "INVALID_STATE_TRANSITION",
      });
    }

    booking.status = BOOKING_STATUS.ARRIVED;
    await booking.save();

    await BookingEvent.create({
      booking_ref_id: ref_id,
      event_type: EVENT_TYPE.ARRIVED,
      location: loc,
      flight_id: null,
    });

    logger.info("booking_arrived", { ref_id, location: loc });
    trackBookingEvent("arrived");

    return booking.toObject();
  });
}

async function cancelBooking(ref_id, { location } = {}) {
  const loc = String(location || "").trim() || "UNKNOWN";

  const resource = `lock:booking:${ref_id}`;
  return withLock(resource, async () => {
    const booking = await Booking.findOne({ ref_id });
    if (!booking) {
      throw new AppError("Booking not found", { statusCode: 404, code: "BOOKING_NOT_FOUND" });
    }

    if (booking.status === BOOKING_STATUS.CANCELLED) {
      return booking.toObject();
    }
    if (booking.status === BOOKING_STATUS.ARRIVED || booking.status === BOOKING_STATUS.DELIVERED) {
      throw new AppError("Cannot cancel a booking that is already ARRIVED/DELIVERED", {
        statusCode: 409,
        code: "INVALID_STATE_TRANSITION",
      });
    }

    booking.status = BOOKING_STATUS.CANCELLED;
    await booking.save();

    await BookingEvent.create({
      booking_ref_id: ref_id,
      event_type: EVENT_TYPE.CANCELLED,
      location: loc,
      flight_id: null,
    });

    logger.info("booking_cancelled", { ref_id, location: loc });
    trackBookingEvent("cancelled");

    return booking.toObject();
  });
}

async function deliverBooking(ref_id, { location } = {}) {
  const loc = String(location || "").trim();
  if (!loc) {
    throw new AppError("location is required", {
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  }

  const resource = `lock:booking:${ref_id}`;
  return withLock(resource, async () => {
    const booking = await Booking.findOne({ ref_id });
    if (!booking) {
      throw new AppError("Booking not found", { statusCode: 404, code: "BOOKING_NOT_FOUND" });
    }
    if (booking.status !== BOOKING_STATUS.ARRIVED) {
      throw new AppError(`Invalid transition from ${booking.status} to DELIVERED`, {
        statusCode: 409,
        code: "INVALID_STATE_TRANSITION",
      });
    }

    booking.status = BOOKING_STATUS.DELIVERED;
    await booking.save();

    await BookingEvent.create({
      booking_ref_id: ref_id,
      event_type: EVENT_TYPE.DELIVERED,
      location: loc,
      flight_id: null,
    });

    logger.info("booking_delivered", { ref_id, location: loc });
    trackBookingEvent("delivered");

    return booking.toObject();
  });
}

async function getBookingHistory(ref_id) {
  const booking = await Booking.findOne({ ref_id }).lean();
  if (!booking) {
    throw new AppError("Booking not found", { statusCode: 404, code: "BOOKING_NOT_FOUND" });
  }

  const timeline = await BookingEvent.find({ booking_ref_id: ref_id })
    .sort({ event_time: 1, _id: 1 })
    .lean();

  return { booking, timeline };
}

module.exports = {
  createBooking,
  departBooking,
  arriveBooking,
  deliverBooking,
  cancelBooking,
  getBookingHistory,
};

