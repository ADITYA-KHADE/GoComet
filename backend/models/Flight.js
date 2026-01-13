const mongoose = require("mongoose");

const FlightSchema = new mongoose.Schema(
  {
    flight_id: { type: String, required: true, trim: true, unique: true, index: true },
    flight_number: { type: String, required: true, trim: true },
    airline_name: { type: String, required: true, trim: true },
    origin: { type: String, required: true, trim: true, index: true },
    destination: { type: String, required: true, trim: true, index: true },
    departure_datetime: { type: Date, required: true, index: true },
    arrival_datetime: { type: Date, required: true, index: true },
  },
  { versionKey: false }
);

FlightSchema.index({ origin: 1, destination: 1, departure_datetime: 1 });
FlightSchema.index({ origin: 1, departure_datetime: 1 });

FlightSchema.pre("validate", function validateDates(next) {
  if (this.departure_datetime && this.arrival_datetime && this.arrival_datetime <= this.departure_datetime) {
    return next(new Error("arrival_datetime must be after departure_datetime"));
  }
  next();
});

module.exports = mongoose.model("Flight", FlightSchema);

