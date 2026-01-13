const mongoose = require("mongoose");
const Flight = require("../models/Flight");
const { env } = require("../config/env");
const { logger } = require("../config/logger");

const AIRPORTS = [
  "DEL",
  "BLR",
  "BOM",
  "HYD",
  "MAA",
  "CCU",
  "AMD",
  "PNQ",
  "GOI",
  "COK",
  "JAI",
  "LKO",
  "TRV",
  "VNS",
  "IXC",
  "DXB",
  "SIN",
  "LHR",
  "JFK",
  "HKG",
];

const AIRLINES = [
  "Air India",
  "IndiGo",
  "SpiceJet",
  "Vistara",
  "AirAsia India",
  "GoAir",
  "Emirates",
  "Singapore Airlines",
  "British Airways",
  "Lufthansa",
];

function randomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateFlightNumber(airline) {
  const airlineCode = {
    "Air India": "AI",
    IndiGo: "6E",
    SpiceJet: "SG",
    Vistara: "UK",
    "AirAsia India": "I5",
    GoAir: "G8",
    Emirates: "EK",
    "Singapore Airlines": "SQ",
    "British Airways": "BA",
    Lufthansa: "LH",
  };
  return `${airlineCode[airline] || "XX"}${randomInt(100, 9999)}`;
}

function generateFlightId(flightNumber, date) {
  const dateStr = date.toISOString().split("T")[0].replace(/-/g, "");
  return `${flightNumber}-${dateStr}`;
}

function generateFlight(origin, destination, baseDate, flightIndex) {
  const airline = randomElement(AIRLINES);
  const flightNumber = generateFlightNumber(airline);

  const departureHour = randomInt(0, 23);
  const departureMinute = randomInt(0, 59);

  const departureDate = new Date(baseDate);
  departureDate.setUTCHours(departureHour, departureMinute, 0, 0);

  const distance = origin === destination ? 0 : 1;
  const isDomestic =
    [
      "DEL",
      "BLR",
      "BOM",
      "HYD",
      "MAA",
      "CCU",
      "AMD",
      "PNQ",
      "GOI",
      "COK",
      "JAI",
      "LKO",
      "TRV",
      "VNS",
      "IXC",
    ].includes(origin) &&
    [
      "DEL",
      "BLR",
      "BOM",
      "HYD",
      "MAA",
      "CCU",
      "AMD",
      "PNQ",
      "GOI",
      "COK",
      "JAI",
      "LKO",
      "TRV",
      "VNS",
      "IXC",
    ].includes(destination);

  const flightDurationHours = isDomestic ? randomInt(1, 4) : randomInt(4, 15);

  const arrivalDate = new Date(departureDate);
  arrivalDate.setUTCHours(arrivalDate.getUTCHours() + flightDurationHours);

  return {
    flight_id: generateFlightId(flightNumber, departureDate),
    flight_number: flightNumber,
    airline_name: airline,
    origin,
    destination,
    departure_datetime: departureDate,
    arrival_datetime: arrivalDate,
  };
}

async function seedFlights() {
  try {
    logger.info("seed_flights_start", { target: 100000 });
    console.log("🌱 Seeding flights...");

    await mongoose.connect(env.MONGODB_URI, {
      maxPoolSize: 20,
    });
    console.log("✅ Connected to MongoDB");

    await Flight.deleteMany({});
    console.log("🗑️  Cleared existing flights");

    const flights = [];
    const startDate = new Date("2026-01-01T00:00:00.000Z");
    const daysToGenerate = 365;

    const routePairs = [];
    for (let i = 0; i < AIRPORTS.length; i++) {
      for (let j = 0; j < AIRPORTS.length; j++) {
        if (i !== j) {
          routePairs.push({ origin: AIRPORTS[i], destination: AIRPORTS[j] });
        }
      }
    }

    console.log(
      `📊 Generating flights for ${routePairs.length} routes over ${daysToGenerate} days...`
    );

    let totalFlights = 0;
    for (const { origin, destination } of routePairs) {
      for (let day = 0; day < daysToGenerate; day++) {
        const currentDate = new Date(startDate);
        currentDate.setUTCDate(currentDate.getUTCDate() + day);

        const flightsPerDay = randomInt(8, 12);
        for (let f = 0; f < flightsPerDay; f++) {
          const flight = generateFlight(origin, destination, currentDate, f);
          flights.push(flight);
          totalFlights++;

          if (flights.length >= 10000) {
            await Flight.insertMany(flights, { ordered: false });
            console.log(`  ✓ Inserted ${totalFlights} flights...`);
            flights.length = 0;
          }
        }
      }
    }

    if (flights.length > 0) {
      await Flight.insertMany(flights, { ordered: false });
      console.log(`  ✓ Inserted ${totalFlights} flights...`);
    }

    const count = await Flight.countDocuments();
    logger.info("seed_flights_complete", { count });
    console.log(
      `\n✅ Seeding complete! Total flights: ${count.toLocaleString()}`
    );

    // Show sample routes
    const sampleRoutes = await Flight.aggregate([
      {
        $group: {
          _id: { origin: "$origin", destination: "$destination" },
          count: { $sum: 1 },
        },
      },
      { $limit: 5 },
    ]);
    console.log("\n📋 Sample route counts:");
    sampleRoutes.forEach((r) => {
      console.log(
        `  ${r._id.origin} → ${r._id.destination}: ${r.count} flights`
      );
    });
  } catch (error) {
    logger.error("seed_flights_error", { error });
    console.error("❌ Error seeding flights:", error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log("\n👋 Disconnected from MongoDB");
    process.exit(0);
  }
}

seedFlights();
