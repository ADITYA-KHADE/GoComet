import { useState, useEffect } from "react";

const AIRPORTS = [
  { code: "DEL", name: "Delhi" },
  { code: "BLR", name: "Bangalore" },
  { code: "BOM", name: "Mumbai" },
  { code: "HYD", name: "Hyderabad" },
  { code: "MAA", name: "Chennai" },
  { code: "CCU", name: "Kolkata" },
  { code: "AMD", name: "Ahmedabad" },
  { code: "PNQ", name: "Pune" },
  { code: "GOI", name: "Goa" },
  { code: "COK", name: "Kochi" },
  { code: "DXB", name: "Dubai" },
  { code: "SIN", name: "Singapore" },
];

function CreateBookingForm({ onBookingCreated }) {
  const [formData, setFormData] = useState({
    origin: "",
    destination: "",
    pieces: "",
    weight_kg: "",
    departure_date: "",
  });
  const [routes, setRoutes] = useState(null);
  const [selectedFlights, setSelectedFlights] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Auto-fetch routes when all required fields are filled
  useEffect(() => {
    if (formData.origin && formData.destination && formData.departure_date) {
      handleSearchRoutes();
    }
  }, [formData.origin, formData.destination, formData.departure_date]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError("");
    setSuccess("");
  };

  const handleSearchRoutes = async () => {
    if (!formData.origin || !formData.destination || !formData.departure_date) {
      return;
    }

    setSearching(true);
    setError("");
    setRoutes(null);
    setSelectedFlights([]);

    try {
      const params = new URLSearchParams({
        origin: formData.origin,
        destination: formData.destination,
        departure_date: formData.departure_date,
      });

      const response = await fetch(`/api/routes?${params}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Failed to fetch routes");
      }

      setRoutes(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  };

  const handleFlightSelect = (flightIds) => {
    setSelectedFlights(flightIds);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (
      !formData.origin ||
      !formData.destination ||
      !formData.pieces ||
      !formData.weight_kg
    ) {
      setError("Please fill in all required fields");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: formData.origin,
          destination: formData.destination,
          pieces: parseInt(formData.pieces),
          weight_kg: parseInt(formData.weight_kg),
          flights: selectedFlights,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Failed to create booking");
      }

      setSuccess(
        `Booking created successfully! Reference ID: ${data.booking.ref_id}`
      );
      setFormData({
        origin: "",
        destination: "",
        pieces: "",
        weight_kg: "",
        departure_date: "",
      });
      setRoutes(null);
      setSelectedFlights([]);

      if (onBookingCreated) {
        onBookingCreated(data.booking);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">
          Create New Booking
        </h2>

        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Route Selection */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Origin Airport *
              </label>
              <select
                name="origin"
                value={formData.origin}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select origin</option>
                {AIRPORTS.map((airport) => (
                  <option key={airport.code} value={airport.code}>
                    {airport.code} - {airport.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Destination Airport *
              </label>
              <select
                name="destination"
                value={formData.destination}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select destination</option>
                {AIRPORTS.map((airport) => (
                  <option key={airport.code} value={airport.code}>
                    {airport.code} - {airport.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Departure Date
              </label>
              <input
                type="date"
                name="departure_date"
                value={formData.departure_date}
                onChange={handleChange}
                min={new Date().toISOString().split("T")[0]}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Cargo Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Number of Pieces *
              </label>
              <input
                type="number"
                name="pieces"
                value={formData.pieces}
                onChange={handleChange}
                min="1"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="e.g., 5"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Total Weight (kg) *
              </label>
              <input
                type="number"
                name="weight_kg"
                value={formData.weight_kg}
                onChange={handleChange}
                min="1"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="e.g., 250"
              />
            </div>
          </div>

          {/* Available Routes */}
          {searching && (
            <div className="text-center py-4">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-2 text-gray-600">
                Searching for available routes...
              </p>
            </div>
          )}

          {routes && (
            <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
              <h3 className="font-semibold text-gray-800 mb-3">
                Available Routes (Optional)
              </h3>

              {/* Direct Flights */}
              {routes.direct_flights?.length > 0 && (
                <div className="mb-4">
                  <h4 className="font-medium text-gray-700 mb-2">
                    Direct Flights
                  </h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {routes.direct_flights.map((flight) => (
                      <label
                        key={flight.flight_id}
                        className="flex items-center p-3 bg-white border border-gray-200 rounded-lg hover:bg-blue-50 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="flight"
                          value={flight.flight_id}
                          checked={
                            selectedFlights.length === 1 &&
                            selectedFlights[0] === flight.flight_id
                          }
                          onChange={() =>
                            handleFlightSelect([flight.flight_id])
                          }
                          className="mr-3"
                        />
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">
                            {flight.airline_name} - {flight.flight_number}
                          </div>
                          <div className="text-sm text-gray-600">
                            {new Date(
                              flight.departure_datetime
                            ).toLocaleString()}{" "}
                            →{" "}
                            {new Date(flight.arrival_datetime).toLocaleString()}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* One-Stop Route */}
              {routes.one_stop_route && (
                <div>
                  <h4 className="font-medium text-gray-700 mb-2">
                    One-Stop Routes
                  </h4>
                  <label className="flex items-start p-3 bg-white border border-gray-200 rounded-lg hover:bg-blue-50 cursor-pointer">
                    <input
                      type="radio"
                      name="flight"
                      checked={selectedFlights.length === 2}
                      onChange={() =>
                        handleFlightSelect(
                          routes.one_stop_route.legs.map((l) => l.flight_id)
                        )
                      }
                      className="mr-3 mt-1"
                    />
                    <div className="flex-1">
                      {routes.one_stop_route.legs.map((leg, idx) => (
                        <div key={leg.flight_id} className="mb-2">
                          <div className="font-medium text-gray-900">
                            Leg {idx + 1}: {leg.airline_name} -{" "}
                            {leg.flight_number}
                          </div>
                          <div className="text-sm text-gray-600">
                            {leg.origin} → {leg.destination}
                          </div>
                          <div className="text-sm text-gray-600">
                            {new Date(leg.departure_datetime).toLocaleString()}{" "}
                            → {new Date(leg.arrival_datetime).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </label>
                </div>
              )}

              {!routes.direct_flights?.length && !routes.one_stop_route && (
                <p className="text-gray-500 text-center py-4">
                  No routes available for selected date
                </p>
              )}
            </div>
          )}

          {/* Submit Button */}
          <div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-medium hover:bg-blue-700 focus:ring-4 focus:ring-blue-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? "Creating Booking..." : "Create Booking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateBookingForm;
