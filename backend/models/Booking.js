const mongoose = require("mongoose");

const BOOKING_STATUS = Object.freeze({
  BOOKED: "BOOKED",
  DEPARTED: "DEPARTED",
  ARRIVED: "ARRIVED",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
});

const BookingSchema = new mongoose.Schema(
  {
    ref_id: { type: String, required: true, trim: true, unique: true, index: true },
    origin: { type: String, required: true, trim: true, index: true },
    destination: { type: String, required: true, trim: true, index: true },
    pieces: { type: Number, required: true, min: 1, validate: Number.isInteger },
    weight_kg: { type: Number, required: true, min: 1, validate: Number.isInteger },
    status: { type: String, required: true, enum: Object.values(BOOKING_STATUS), index: true },
    flights: {
      type: [{ type: String, ref: "Flight" }],
      default: [],
      validate: {
        validator(v) {
          return Array.isArray(v) && v.length <= 2;
        },
        message: "flights can have at most 2 flight_id entries",
      },
    },
  },
  {
    versionKey: false,
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
  }
);

BookingSchema.index({ status: 1, updated_at: -1 });
BookingSchema.index({ created_at: -1 });

module.exports = {
  Booking: mongoose.model("Booking", BookingSchema),
  BOOKING_STATUS,
};

