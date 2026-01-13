const routesService = require("../routesService");
const Flight = require("../../models/Flight");
const { redis } = require("../../config/redis");

jest.mock("../../models/Flight");
jest.mock("../../config/redis");
jest.mock("../../config/logger");

describe("RoutesService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("getRoutes", () => {
    const mockDirectFlights = [
      {
        flight_id: "AI123-20260115",
        flight_number: "AI123",
        airline_name: "Air India",
        origin: "DEL",
        destination: "BLR",
        departure_datetime: new Date("2026-01-15T10:00:00Z"),
        arrival_datetime: new Date("2026-01-15T12:30:00Z"),
      },
      {
        flight_id: "6E456-20260115",
        flight_number: "6E456",
        airline_name: "IndiGo",
        origin: "DEL",
        destination: "BLR",
        departure_datetime: new Date("2026-01-15T14:00:00Z"),
        arrival_datetime: new Date("2026-01-15T16:30:00Z"),
      },
    ];

    it("should return direct flights when available", async () => {
      Flight.find.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockDirectFlights),
      });

      Flight.findOne.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(null),
      });

      redis.get.mockResolvedValue(null);
      redis.set.mockResolvedValue("OK");

      const result = await routesService.getRoutes({
        origin: "DEL",
        destination: "BLR",
        departure_date: "2026-01-15",
      });

      expect(result.origin).toBe("DEL");
      expect(result.destination).toBe("BLR");
      expect(result.direct_flights).toHaveLength(2);
      expect(result.one_stop_route).toBeNull();
    });

    it("should return one-stop route when direct flights not available", async () => {
      const leg1 = {
        flight_id: "AI123-20260115",
        origin: "DEL",
        destination: "HYD",
        departure_datetime: new Date("2026-01-15T10:00:00Z"),
        arrival_datetime: new Date("2026-01-15T12:00:00Z"),
      };

      const leg2 = {
        flight_id: "6E456-20260115",
        origin: "HYD",
        destination: "BLR",
        departure_datetime: new Date("2026-01-15T14:00:00Z"),
        arrival_datetime: new Date("2026-01-15T16:00:00Z"),
      };

      Flight.find.mockReturnValueOnce({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([]),
      });

      Flight.find.mockReturnValueOnce({
        sort: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([leg1]),
      });

      Flight.findOne.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(leg2),
      });

      redis.get.mockResolvedValue(null);
      redis.set.mockResolvedValue("OK");

      const result = await routesService.getRoutes({
        origin: "DEL",
        destination: "BLR",
        departure_date: "2026-01-15",
      });

      expect(result.direct_flights).toHaveLength(0);
      expect(result.one_stop_route).toBeTruthy();
      expect(result.one_stop_route.legs).toHaveLength(2);
      expect(result.one_stop_route.legs[0].origin).toBe("DEL");
      expect(result.one_stop_route.legs[1].destination).toBe("BLR");
    });

    it("should use cached data when available", async () => {
      const cachedData = {
        origin: "DEL",
        destination: "BLR",
        departure_date: "2026-01-15",
        direct_flights: mockDirectFlights,
        one_stop_route: null,
      };

      redis.get.mockResolvedValue(JSON.stringify(cachedData));

      const result = await routesService.getRoutes({
        origin: "DEL",
        destination: "BLR",
        departure_date: "2026-01-15",
      });

      expect(result).toEqual(cachedData);
      expect(Flight.find).not.toHaveBeenCalled();
    });

    it("should throw error for missing origin", async () => {
      await expect(
        routesService.getRoutes({
          origin: "",
          destination: "BLR",
          departure_date: "2026-01-15",
        })
      ).rejects.toThrow("origin and destination are required");
    });

    it("should throw error for same origin and destination", async () => {
      await expect(
        routesService.getRoutes({
          origin: "DEL",
          destination: "DEL",
          departure_date: "2026-01-15",
        })
      ).rejects.toThrow("origin and destination must be different");
    });

    it("should throw error for invalid date format", async () => {
      await expect(
        routesService.getRoutes({
          origin: "DEL",
          destination: "BLR",
          departure_date: "invalid-date",
        })
      ).rejects.toThrow("departure_date must be YYYY-MM-DD");
    });

    it("should handle Redis cache failures gracefully", async () => {
      redis.get.mockRejectedValue(new Error("Redis connection failed"));
      redis.set.mockRejectedValue(new Error("Redis connection failed"));

      Flight.find.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockDirectFlights),
      });

      Flight.findOne.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(null),
      });

      const result = await routesService.getRoutes({
        origin: "DEL",
        destination: "BLR",
        departure_date: "2026-01-15",
      });

      expect(result.direct_flights).toHaveLength(2);
    });
  });
});
