const { asyncHandler } = require("../utils/errors");
const bookingService = require("../services/bookingService");

const createBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.createBooking(req.body || {});
  res.status(201).json({ booking });
});

const departBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.departBooking(req.params.ref_id, req.body || {});
  res.json({ booking });
});

const arriveBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.arriveBooking(req.params.ref_id, req.body || {});
  res.json({ booking });
});

const deliverBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.deliverBooking(req.params.ref_id, req.body || {});
  res.json({ booking });
});

const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.cancelBooking(req.params.ref_id, req.body || {});
  res.json({ booking });
});

const getBookingHistory = asyncHandler(async (req, res) => {
  const data = await bookingService.getBookingHistory(req.params.ref_id);
  res.json(data);
});

module.exports = {
  createBooking,
  departBooking,
  arriveBooking,
  deliverBooking,
  cancelBooking,
  getBookingHistory,
};

