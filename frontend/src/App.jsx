import { useState } from "react";
import CreateBookingForm from "./components/CreateBookingForm";
import SearchBooking from "./components/SearchBooking";
import BookingDetail from "./components/BookingDetail";
import "./App.css";

function App() {
  const [activeTab, setActiveTab] = useState("create");
  const [selectedBooking, setSelectedBooking] = useState(null);

  const handleBookingCreated = (booking) => {
    setSelectedBooking(booking.ref_id);
    setActiveTab("search");
  };

  const handleBookingSelected = (refId) => {
    setSelectedBooking(refId);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-blue-600 text-white shadow-lg">
        <div className="container mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold">
            ✈️ Air Cargo Booking & Tracking
          </h1>
          <p className="text-blue-100 mt-1">
            Manage and track your air cargo shipments
          </p>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-white border-b shadow-sm sticky top-0 z-10">
        <div className="container mx-auto px-4">
          <div className="flex space-x-1">
            <button
              onClick={() => setActiveTab("create")}
              className={`px-6 py-4 font-medium transition-colors ${
                activeTab === "create"
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Create Booking
            </button>
            <button
              onClick={() => setActiveTab("search")}
              className={`px-6 py-4 font-medium transition-colors ${
                activeTab === "search"
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Track Booking
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {activeTab === "create" && (
          <CreateBookingForm onBookingCreated={handleBookingCreated} />
        )}
        {activeTab === "search" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1">
              <SearchBooking
                onBookingSelected={handleBookingSelected}
                initialRefId={selectedBooking}
              />
            </div>
            <div className="lg:col-span-2">
              {selectedBooking && <BookingDetail refId={selectedBooking} />}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-gray-800 text-gray-300 mt-16">
        <div className="container mx-auto px-4 py-6 text-center">
          <p>&copy; 2026 Air Cargo Tracking System. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
