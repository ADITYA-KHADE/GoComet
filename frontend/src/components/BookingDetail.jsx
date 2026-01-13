import { useState, useEffect } from "react";

const STATUS_COLORS = {
  BOOKED: "bg-blue-100 text-blue-800 border-blue-200",
  DEPARTED: "bg-yellow-100 text-yellow-800 border-yellow-200",
  ARRIVED: "bg-green-100 text-green-800 border-green-200",
  DELIVERED: "bg-purple-100 text-purple-800 border-purple-200",
  CANCELLED: "bg-red-100 text-red-800 border-red-200",
};

const EVENT_ICONS = {
  BOOKED: "📦",
  DEPARTED: "🛫",
  ARRIVED: "🛬",
  DELIVERED: "✅",
  CANCELLED: "❌",
};

function BookingDetail({ refId }) {
  const [booking, setBooking] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState("");

  // Form states for actions
  const [departForm, setDepartForm] = useState({ location: "", flight_id: "" });
  const [arriveForm, setArriveForm] = useState({ location: "" });
  const [deliverForm, setDeliverForm] = useState({ location: "" });
  const [showDepartForm, setShowDepartForm] = useState(false);
  const [showArriveForm, setShowArriveForm] = useState(false);
  const [showDeliverForm, setShowDeliverForm] = useState(false);

  useEffect(() => {
    if (refId) {
      fetchBookingDetails();
    }
  }, [refId]);

  const fetchBookingDetails = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/bookings/${refId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error?.message || "Failed to fetch booking details"
        );
      }

      setBooking(data.booking);
      setTimeline(data.timeline || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDepart = async (e) => {
    e.preventDefault();
    setActionLoading("depart");
    setError("");

    try {
      const response = await fetch(`/api/bookings/${refId}/depart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(departForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Failed to mark as departed");
      }

      setShowDepartForm(false);
      setDepartForm({ location: "", flight_id: "" });
      await fetchBookingDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  };

  const handleArrive = async (e) => {
    e.preventDefault();
    setActionLoading("arrive");
    setError("");

    try {
      const response = await fetch(`/api/bookings/${refId}/arrive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(arriveForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Failed to mark as arrived");
      }

      setShowArriveForm(false);
      setArriveForm({ location: "" });
      await fetchBookingDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  };

  const handleDeliver = async (e) => {
    e.preventDefault();
    setActionLoading("deliver");
    setError("");

    try {
      const response = await fetch(`/api/bookings/${refId}/deliver`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deliverForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Failed to mark as delivered");
      }

      setShowDeliverForm(false);
      setDeliverForm({ location: "" });
      await fetchBookingDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  };

  const handleCancel = async () => {
    if (!confirm("Are you sure you want to cancel this booking?")) {
      return;
    }

    setActionLoading("cancel");
    setError("");

    try {
      const response = await fetch(`/api/bookings/${refId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: booking?.origin || "UNKNOWN" }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Failed to cancel booking");
      }

      await fetchBookingDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-md p-8 text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        <p className="mt-4 text-gray-600">Loading booking details...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
          {error}
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="bg-white rounded-lg shadow-md p-8 text-center text-gray-500">
        <p>No booking selected. Search for a booking to view details.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Booking Info Card */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">
              Booking Details
            </h2>
            <p className="text-gray-600 text-sm mt-1">
              Reference: {booking.ref_id}
            </p>
          </div>
          <span
            className={`px-4 py-2 rounded-lg font-semibold border ${
              STATUS_COLORS[booking.status]
            }`}
          >
            {booking.status}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">
              Origin
            </p>
            <p className="text-lg font-bold text-gray-800">{booking.origin}</p>
          </div>
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">
              Destination
            </p>
            <p className="text-lg font-bold text-gray-800">
              {booking.destination}
            </p>
          </div>
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">
              Pieces
            </p>
            <p className="text-lg font-bold text-gray-800">{booking.pieces}</p>
          </div>
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">
              Weight
            </p>
            <p className="text-lg font-bold text-gray-800">
              {booking.weight_kg} kg
            </p>
          </div>
        </div>

        <div className="text-sm text-gray-600 space-y-1">
          <p>Created: {new Date(booking.created_at).toLocaleString()}</p>
          <p>Last Updated: {new Date(booking.updated_at).toLocaleString()}</p>
          {booking.flights && booking.flights.length > 0 && (
            <p>Flights: {booking.flights.join(", ")}</p>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      {booking.status !== "CANCELLED" && booking.status !== "DELIVERED" && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Actions</h3>
          <div className="flex flex-wrap gap-3">
            {booking.status === "BOOKED" && (
              <>
                <button
                  onClick={() => setShowDepartForm(!showDepartForm)}
                  className="px-4 py-2 bg-yellow-600 text-white rounded-lg font-medium hover:bg-yellow-700 transition-colors"
                >
                  Mark as Departed
                </button>
                <button
                  onClick={handleCancel}
                  disabled={actionLoading === "cancel"}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  {actionLoading === "cancel"
                    ? "Cancelling..."
                    : "Cancel Booking"}
                </button>
              </>
            )}
            {booking.status === "DEPARTED" && (
              <>
                <button
                  onClick={() => setShowArriveForm(!showArriveForm)}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
                >
                  Mark as Arrived
                </button>
                <button
                  onClick={handleCancel}
                  disabled={actionLoading === "cancel"}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  {actionLoading === "cancel"
                    ? "Cancelling..."
                    : "Cancel Booking"}
                </button>
              </>
            )}
            {booking.status === "ARRIVED" && (
              <button
                onClick={() => setShowDeliverForm(!showDeliverForm)}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors"
              >
                Mark as Delivered
              </button>
            )}
          </div>

          {/* Depart Form */}
          {showDepartForm && (
            <form
              onSubmit={handleDepart}
              className="mt-4 p-4 bg-gray-50 rounded-lg space-y-3"
            >
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Departure Location *
                </label>
                <input
                  type="text"
                  value={departForm.location}
                  onChange={(e) =>
                    setDepartForm({ ...departForm, location: e.target.value })
                  }
                  placeholder="e.g., DEL"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Flight ID (Optional)
                </label>
                <input
                  type="text"
                  value={departForm.flight_id}
                  onChange={(e) =>
                    setDepartForm({ ...departForm, flight_id: e.target.value })
                  }
                  placeholder="e.g., AI123-20260112"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={actionLoading === "depart"}
                  className="px-4 py-2 bg-yellow-600 text-white rounded-lg font-medium hover:bg-yellow-700 disabled:opacity-50"
                >
                  {actionLoading === "depart" ? "Submitting..." : "Submit"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDepartForm(false)}
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-400"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Arrive Form */}
          {showArriveForm && (
            <form
              onSubmit={handleArrive}
              className="mt-4 p-4 bg-gray-50 rounded-lg space-y-3"
            >
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Arrival Location *
                </label>
                <input
                  type="text"
                  value={arriveForm.location}
                  onChange={(e) => setArriveForm({ location: e.target.value })}
                  placeholder="e.g., BLR"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={actionLoading === "arrive"}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50"
                >
                  {actionLoading === "arrive" ? "Submitting..." : "Submit"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowArriveForm(false)}
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-400"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Deliver Form */}
          {showDeliverForm && (
            <form
              onSubmit={handleDeliver}
              className="mt-4 p-4 bg-gray-50 rounded-lg space-y-3"
            >
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Delivery Location *
                </label>
                <input
                  type="text"
                  value={deliverForm.location}
                  onChange={(e) => setDeliverForm({ location: e.target.value })}
                  placeholder="e.g., BLR"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={actionLoading === "deliver"}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50"
                >
                  {actionLoading === "deliver" ? "Submitting..." : "Submit"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeliverForm(false)}
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-400"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Timeline */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-6">
          Event Timeline
        </h3>

        {timeline.length === 0 ? (
          <p className="text-gray-500 text-center py-4">
            No events recorded yet
          </p>
        ) : (
          <div className="relative">
            {/* Timeline Line */}
            <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-200"></div>

            {/* Events */}
            <div className="space-y-6">
              {timeline.map((event, index) => (
                <div key={event._id} className="relative flex items-start">
                  {/* Icon */}
                  <div className="shrink-0 w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-2xl relative z-10">
                    {EVENT_ICONS[event.event_type] || "📍"}
                  </div>

                  {/* Content */}
                  <div className="ml-4 flex-1 bg-gray-50 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-gray-800">
                        {event.event_type}
                      </h4>
                      <span className="text-xs text-gray-500">
                        {new Date(event.event_time).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">
                      <span className="font-medium">Location:</span>{" "}
                      {event.location}
                    </p>
                    {event.flight_id && (
                      <p className="text-sm text-gray-600">
                        <span className="font-medium">Flight:</span>{" "}
                        {event.flight_id}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default BookingDetail;
