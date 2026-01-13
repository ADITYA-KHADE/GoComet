const express = require("express");
const bookingController = require("../controllers/bookingController");

const router = express.Router();

router.post("/", bookingController.createBooking);

router.get("/:ref_id", bookingController.getBookingHistory);

router.post("/:ref_id/depart", bookingController.departBooking);

router.post("/:ref_id/arrive", bookingController.arriveBooking);

router.post("/:ref_id/deliver", bookingController.deliverBooking);

router.post("/:ref_id/cancel", bookingController.cancelBooking);

module.exports = router;
