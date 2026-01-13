import { useState, useEffect } from "react";

function SearchBooking({ onBookingSelected, initialRefId }) {
  const [refId, setRefId] = useState(initialRefId || "");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialRefId) {
      setRefId(initialRefId);
      handleSearch(initialRefId);
    }
  }, [initialRefId]);

  const handleSearch = async (searchRefId = refId) => {
    const trimmedRefId = searchRefId.trim();
    if (!trimmedRefId) {
      setError("Please enter a booking reference ID");
      return;
    }

    setSearching(true);
    setError("");

    try {
      const response = await fetch(`/api/bookings/${trimmedRefId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Booking not found");
      }

      if (onBookingSelected) {
        onBookingSelected(trimmedRefId);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSearch();
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-xl font-bold text-gray-800 mb-4">Search Booking</h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Booking Reference ID
          </label>
          <input
            type="text"
            value={refId}
            onChange={(e) => {
              setRefId(e.target.value);
              setError("");
            }}
            placeholder="e.g., BK-20260112-A1B2C3"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={searching}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-blue-700 focus:ring-4 focus:ring-blue-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {searching ? "Searching..." : "Search"}
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-gray-200">
        <h3 className="text-sm font-semibold text-gray-700 mb-2">Quick Tips</h3>
        <ul className="text-xs text-gray-600 space-y-1">
          <li>• Reference IDs are in format: BK-YYYYMMDD-XXXXXX</li>
          <li>• Created bookings are shown in the booking detail panel</li>
          <li>• Use the Create Booking tab to make a new shipment</li>
        </ul>
      </div>
    </div>
  );
}

export default SearchBooking;
