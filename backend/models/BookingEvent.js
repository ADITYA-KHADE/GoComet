const mongoose = require("mongoose");

const EVENT_TYPE = Object.freeze({
  BOOKED: "BOOKED",
  DEPARTED: "DEPARTED",
  ARRIVED: "ARRIVED",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
});

const BookingEventSchema = new mongoose.Schema(
  {
    booking_ref_id: { type: String, required: true, trim: true, index: true },
    event_type: { type: String, required: true, enum: Object.values(EVENT_TYPE), index: true },
    location: { type: String, required: true, trim: true },
    flight_id: { type: String, trim: true, default: null },
    event_time: { type: Date, required: true, default: Date.now, index: true },
  },
  { versionKey: false }
);

BookingEventSchema.index({ booking_ref_id: 1, event_time: 1 });

module.exports = {
  BookingEvent: mongoose.model("BookingEvent", BookingEventSchema),
  EVENT_TYPE,
};

