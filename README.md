# Air Cargo Booking & Tracking Platform

End-to-end system for searching routes, creating bookings, tracking cargo milestones, and monitoring operational health. The project is designed as a reference implementation that highlights architecture choices, observability hooks, and performance considerations for high-volume logistics workloads.

---

## 1. System Overview

- **Frontend** ([frontend/src](frontend/src)) — React + Vite single-page app with Tailwind-based styling, focused on a clean, low-friction workflow for Create/Search/Track screens.
- **Backend** ([backend/server.js](backend/server.js)) — Express service exposing booking + route APIs, backed by MongoDB for persistence and Redis for caching/locking.
- **Infrastructure assumptions** — MongoDB Atlas or self-hosted Mongo, Redis Cloud or local Redis, Node.js 20+, npm.

---

## 2. High-Level Design (HLD)

```
┌──────────────┐      HTTPS       ┌─────────────────────┐      Mongo queries      ┌──────────────┐
│ React Client │ ───────────────▶ │ Express API Gateway │ ───────────────────────▶│ MongoDB Atlas│
└──────────────┘                  └─────────┬──────────┘                         └──────────────┘
                                             │                                      ▲
                                             │ Redis cache/locks                    │
                                             ▼                                      │
                                         ┌────────────┐   cache hits/misses   ┌────────────┐
                                         │ Redis Cloud│◀──────────────────────│ Metrics API│
                                         └────────────┘                       └────────────┘
```

- API surface split into `/api/routes` for search and `/api/bookings` for lifecycle actions.
- Service emits structured JSON logs (Winston) for centralized ingestion.
- Metrics hooks in [backend/utils/metrics.js](backend/utils/metrics.js) allow plugging in Prometheus/OpenTelemetry exporters.

---

## 3. Low-Level Design (LLD)

```
backend/
├── config/        # DB, Redis, logger, env, locks
├── controllers/   # HTTP transports → service calls
├── middleware/    # request logging, error envelopes
├── models/        # mongoose schemas + indexes
├── routes/        # Express routers (bookings, routes)
├── services/      # Core domain logic (booking, routes)
├── scripts/       # Seed utilities
└── utils/         # Errors, metrics helpers

frontend/
└── src/
    ├── components/
    │   ├── CreateBookingForm.jsx
    │   ├── SearchBooking.jsx
    │   └── BookingDetail.jsx
    ├── App.jsx
    ├── App.css / index.css
    └── main.jsx
```

Controllers remain intentionally thin; all validation, caching, and locking are handled inside services to keep HTTP layers stateless.

---

## 4. Getting Started

### Prerequisites

- Node.js 20+
- npm 10+
- MongoDB connection string (local or Atlas)
- Redis endpoint (local or Redis Cloud; optional but recommended)

### Install dependencies

```bash
npm install
npm install --prefix frontend
```

### Configure environment

```bash
cp .env.example .env
# Fill in MONGODB_URI, REDIS_URL, etc.
```

Key variables defined in [backend/config/env.js](backend/config/env.js):

| Name | Purpose | Notes |
| --- | --- | --- |
| `PORT` | Express port | Defaults to 5000 |
| `MONGODB_URI` | MongoDB connection | Required |
| `REDIS_URL` | Redis/Redlock connection | Graceful fallback if empty |
| `ROUTES_CACHE_TTL_SECONDS` | Cache TTL for `/api/routes` | Default 300 |
| `LOCK_TTL_MS` | Distributed lock duration | Default 5000 |
| `LOG_LEVEL` | Winston level | `debug` in dev |

### Useful scripts

```bash
npm run seed:flights   # Load sample flight schedule
npm run server         # Backend only (nodemon)
npm run client         # Frontend dev server (Vite)
npm run dev            # Concurrent backend + frontend
```

Frontend is available on http://localhost:5173 and backend health at http://localhost:5000/api/health.

---

## 5. Database Choice & Modeling

- **MongoDB** chosen for its flexible schema (bookings require dynamic flight legs) and native TTL/indexing capabilities.
- Collections defined in [backend/models](backend/models):
  - `Booking`: unique `ref_id`, `origin`, `destination`, `status`, `pieces`, `weight_kg`, optional `flights` (max two). Indexes: `ref_id` (unique), compound `{ origin, destination }`, and `status` for operational filters.
  - `BookingEvent`: timeline entries with `booking_ref_id`, `event_type`, `location`, `flight_id`. Compound index `{ booking_ref_id, event_time }` accelerates history queries.
  - `Flight`: authoritative schedule list. Compound index `{ origin, destination, departure_datetime }` fuels search + caching heuristics.

The `Booking` lifecycle is enforced in [backend/services/bookingService.js](backend/services/bookingService.js) to guarantee valid transitions: `BOOKED → DEPARTED → ARRIVED → DELIVERED` with cancellation allowed from `BOOKED` and `DEPARTED` only.

---

## 6. Performance & Optimization Strategies

- **Redis caching** ([backend/services/routesService.js](backend/services/routesService.js)) stores route responses for 5 minutes to absorb repeated searches. Cache keys encode `origin`, `destination`, and `departure_date`.
- **Distributed locking** via Redlock ([backend/config/redlock.js](backend/config/redlock.js)) ensures mutually exclusive booking updates (depart/arrive/deliver/cancel) even with multiple worker replicas.
- **Lean Mongo reads**: `.lean()` is consistently applied on read-heavy endpoints to skip Mongoose hydration overhead.
- **Targeted projections & limits**: Route search caps first-leg enumeration to 60 flights per day to bound fan-out.
- **Graceful degradation**: If Redis is offline, the service logs `redis_unavailable` and continues with direct DB hits, preventing outages.

---

## 7. Database Indexing

Indexes are declared inside the Mongoose schemas:

- `FlightSchema.index({ origin: 1, destination: 1, departure_datetime: 1 });`
- `BookingSchema.index({ ref_id: 1 }, { unique: true });`
- `BookingEventSchema.index({ booking_ref_id: 1, event_time: 1 });`

These cover the dominant query patterns: search by route + date, retrieve bookings by reference, and fetch ordered event timelines.

---

## 8. Use of Caching

- Route cache described above.
- Redis also powers Redlock; the same connection (with TLS auto-enabled for `rediss://`) is shared by caching and locking layers.
- Cache metrics (`trackCacheHit/trackCacheMiss`) let you export hit ratios for dashboards.

---

## 9. Unit Tests & Quality Gates

- Jest-based suites live under [backend/services/__tests__](backend/services/__tests__).
- Run `npm test` for a full pass and coverage report (stored under `coverage/`).
- Tests cover booking lifecycle transitions, validation errors, and route search scenarios (cache hit/miss, direct vs. 1-stop).

> Tip: ensure Redis/Mongo mocks mimic chained methods (`sort().limit().lean()`) to keep tests aligned with service code.

---

## 10. Monitoring & Observability

- **Logging**: [backend/config/logger.js](backend/config/logger.js) configures Winston with JSON formatting, service metadata, and log levels from `LOG_LEVEL`.
- **Request logging**: [backend/middleware/requestLogger.js](backend/middleware/requestLogger.js) captures method, path, latency.
- **Error envelopes**: [backend/middleware/errorHandler.js](backend/middleware/errorHandler.js) standardizes error payloads with correlation fields.
- **Metrics hooks**: [backend/utils/metrics.js](backend/utils/metrics.js) exposes a small API (`trackBookingEvent`, `trackCacheHit/Miss`) that can be wired to Prometheus/OpenTelemetry within `metrics.js` without touching business logic.

---

## 11. UI Cleanliness & UX Notes

- Components keep logic localized (form state in `CreateBookingForm`, search results in `SearchBooking`, timeline view in `BookingDetail`).
- Tailwind 4 utility classes (via `@tailwindcss/vite`) ensure consistent spacing/typography while staying theme-agnostic.
- Responsive layout verified at common breakpoints; tables collapse into stacked cards under 640px.
- Reference ID format (`BK-YYYYMMDD-XXXXXX`) is surfaced in helper text to reduce invalid searches.

---

## 12. API Surface (Summary)

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/routes?origin=DEL&destination=BLR&departure_date=2026-01-15` | GET | Direct and one-stop flight options |
| `/api/bookings` | POST | Create booking and seed event timeline |
| `/api/bookings/:ref_id` | GET | Booking + chronological event history |
| `/api/bookings/:ref_id/depart` | POST | Transition BOOKED → DEPARTED + optional flight attach |
| `/api/bookings/:ref_id/arrive` | POST | Transition DEPARTED → ARRIVED |
| `/api/bookings/:ref_id/deliver` | POST | Transition ARRIVED → DELIVERED |
| `/api/bookings/:ref_id/cancel` | POST | Cancel BOOKED/DEPARTED bookings |

All endpoints return structured errors via `AppError` with codes (`VALIDATION_ERROR`, `BOOKING_NOT_FOUND`, etc.) to streamline client handling.

---

## 13. Evaluation Criteria Coverage

| Criterion | How it is addressed |
| --- | --- |
| **DB choice & modeling** | MongoDB with explicit schemas, lifecycle validation, and compound indexes (see Section 5). |
| **Code structure** | Layered backend (config → controller → service → model) and modular frontend components; see Section 3. |
| **Performance optimization** | Redis caching, lean queries, request caps, graceful degradation (Section 6). |
| **Database indexing** | Schema-level indexes for flights, bookings, and events (Section 7). |
| **Use of caching** | Route cache + distributed locks on the shared Redis connection (Section 8). |
| **Unit tests** | Jest suites for booking/routes services with coverage artifacts (Section 9). |
| **Monitoring** | Structured logging, request logging, metrics hooks for cache + booking events (Section 10). |
| **UI cleanliness (simple, usable)** | Three focused React screens, Tailwind styling, responsive layouts (Section 11). |
| **Documentation (HLD/LLD)** | This README doubles as living documentation with HLD diagram and LLD module map; extend as needed. |

---

## 14. Troubleshooting & Ops Tips

- **Redis TLS issues**: Update `REDIS_URL` to `redis://` for non-TLS endpoints or `rediss://` with the correct TLS port. Logs labeled `redis_error` pinpoint handshake failures.
- **Mongo migrations**: Use [backend/scripts/seedFlights.js](backend/scripts/seedFlights.js) for fixture data; adapt for migrations.
- **Port conflicts**: Override `PORT` or Vite’s default (`VITE_PORT`) via `.env`.
- **Graceful shutdown**: `server.js` listens for `SIGTERM` (Node default) — wrap your process manager (PM2, Docker, systemd) accordingly.

---

## 15. Example Usage

```bash
# Create a booking
curl -X POST http://localhost:5000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{
    "origin": "DEL",
    "destination": "BLR",
    "pieces": 10,
    "weight_kg": 500,
    "flights": ["AI123-20260115"]
  }'

# Fetch booking history
curl http://localhost:5000/api/bookings/BK-20260115-A1B2C3

# Route search
curl "http://localhost:5000/api/routes?origin=DEL&destination=BLR&departure_date=2026-01-15"
```

---

Need more depth? Open issues and design notes live alongside the code; contributions are welcome via pull requests.
