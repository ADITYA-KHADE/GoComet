const bookingService = require("../bookingService");
const { Booking, BOOKING_STATUS } = require("../../models/Booking");
const { BookingEvent } = require("../../models/BookingEvent");
const Flight = require("../../models/Flight");

jest.mock("../../models/Booking");
jest.mock("../../models/BookingEvent");
jest.mock("../../models/Flight");
jest.mock("../../config/redlock");
jest.mock("../../config/logger");

describe("BookingService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("createBooking", () => {
    it("should create a booking with valid data", async () => {
      const mockBooking = {
        ref_id: "BK-20260112-ABC123",
        origin: "DEL",
        destination: "BLR",
        pieces: 10,
        weight_kg: 500,
        status: BOOKING_STATUS.BOOKED,
        flights: [],
        toObject: jest.fn().mockReturnThis(),
      };

      Booking.exists.mockResolvedValue(null);
      Booking.create.mockResolvedValue(mockBooking);
      BookingEvent.create.mockResolvedValue({});
      Flight.countDocuments.mockResolvedValue(0);

      const result = await bookingService.createBooking({
        origin: "DEL",
        destination: "BLR",
        pieces: 10,
        weight_kg: 500,
        flights: [],
      });

      expect(result.origin).toBe("DEL");
      expect(result.destination).toBe("BLR");
      expect(Booking.create).toHaveBeenCalled();
      expect(BookingEvent.create).toHaveBeenCalled();
    });

    it("should throw error if origin equals destination", async () => {
      await expect(
        bookingService.createBooking({
          origin: "DEL",
          destination: "DEL",
          pieces: 10,
          weight_kg: 500,
        })
      ).rejects.toThrow("origin and destination must be different");
    });

    it("should throw error for invalid pieces", async () => {
      await expect(
        bookingService.createBooking({
          origin: "DEL",
          destination: "BLR",
          pieces: -5,
          weight_kg: 500,
        })
      ).rejects.toThrow("pieces must be a positive integer");
    });

    it("should throw error for invalid weight_kg", async () => {
      await expect(
        bookingService.createBooking({
          origin: "DEL",
          destination: "BLR",
          pieces: 10,
          weight_kg: 0,
        })
      ).rejects.toThrow("weight_kg must be a positive integer");
    });

    it("should validate flight IDs exist", async () => {
      Flight.countDocuments.mockResolvedValue(1); // Only 1 found but 2 provided

      await expect(
        bookingService.createBooking({
          origin: "DEL",
          destination: "BLR",
          pieces: 10,
          weight_kg: 500,
          flights: ["FL001", "FL002"],
        })
      ).rejects.toThrow("One or more flight_id values are invalid");
    });
  });

  describe("departBooking", () => {
    it("should mark booking as departed", async () => {
      const mockBooking = {
        ref_id: "BK-20260112-ABC123",
        status: BOOKING_STATUS.BOOKED,
        flights: [],
        save: jest.fn(),
        toObject: jest.fn().mockReturnThis(),
      };

      Booking.findOne.mockResolvedValue(mockBooking);
      Flight.exists.mockResolvedValue(true);
      BookingEvent.create.mockResolvedValue({});

      const result = await bookingService.departBooking("BK-20260112-ABC123", {
        location: "DEL",
        flight_id: "FL001",
      });

      expect(mockBooking.status).toBe(BOOKING_STATUS.DEPARTED);
      expect(mockBooking.save).toHaveBeenCalled();
      expect(BookingEvent.create).toHaveBeenCalled();
    });

    it("should throw error if booking not found", async () => {
      Booking.findOne.mockResolvedValue(null);

      await expect(
        bookingService.departBooking("BK-INVALID", { location: "DEL" })
      ).rejects.toThrow("Booking not found");
    });

    it("should throw error for invalid state transition", async () => {
      const mockBooking = {
        status: BOOKING_STATUS.ARRIVED,
      };

      Booking.findOne.mockResolvedValue(mockBooking);

      await expect(
        bookingService.departBooking("BK-20260112-ABC123", { location: "DEL" })
      ).rejects.toThrow("Invalid transition from ARRIVED to DEPARTED");
    });
  });

  describe("cancelBooking", () => {
    it("should cancel a BOOKED booking", async () => {
      const mockBooking = {
        status: BOOKING_STATUS.BOOKED,
        save: jest.fn(),
        toObject: jest.fn().mockReturnThis(),
      };

      Booking.findOne.mockResolvedValue(mockBooking);
      BookingEvent.create.mockResolvedValue({});

      const result = await bookingService.cancelBooking("BK-20260112-ABC123", {
        location: "DEL",
      });

      expect(mockBooking.status).toBe(BOOKING_STATUS.CANCELLED);
      expect(mockBooking.save).toHaveBeenCalled();
    });

    it("should not cancel ARRIVED booking", async () => {
      const mockBooking = {
        status: BOOKING_STATUS.ARRIVED,
      };

      Booking.findOne.mockResolvedValue(mockBooking);

      await expect(
        bookingService.cancelBooking("BK-20260112-ABC123", { location: "DEL" })
      ).rejects.toThrow("Cannot cancel a booking that is already ARRIVED/DELIVERED");
    });

    it("should not cancel DELIVERED booking", async () => {
      const mockBooking = {
        status: BOOKING_STATUS.DELIVERED,
      };

      Booking.findOne.mockResolvedValue(mockBooking);

      await expect(
        bookingService.cancelBooking("BK-20260112-ABC123", { location: "DEL" })
      ).rejects.toThrow("Cannot cancel a booking that is already ARRIVED/DELIVERED");
    });
  });

  describe("getBookingHistory", () => {
    it("should return booking with timeline", async () => {
      const mockBooking = {
        ref_id: "BK-20260112-ABC123",
        origin: "DEL",
        destination: "BLR",
      };

      const mockTimeline = [
        { event_type: "BOOKED", location: "DEL" },
        { event_type: "DEPARTED", location: "DEL" },
      ];

      Booking.findOne.mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockBooking),
      });

      BookingEvent.find.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockTimeline),
      });

      const result = await bookingService.getBookingHistory("BK-20260112-ABC123");

      expect(result.booking).toEqual(mockBooking);
      expect(result.timeline).toEqual(mockTimeline);
    });

    it("should throw error if booking not found", async () => {
      Booking.findOne.mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });

      await expect(
        bookingService.getBookingHistory("BK-INVALID")
      ).rejects.toThrow("Booking not found");
    });
  });
});
