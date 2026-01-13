const express = require("express");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const connectDB = require("./config/connectdb");
const { connectRedis } = require("./config/redis");
const { env } = require("./config/env");
const { logger } = require("./config/logger");
const { requestLogger } = require("./middleware/requestLogger");
const { errorHandler } = require("./middleware/errorHandler");
const { notFound } = require("./middleware/notFound");
const { getMetrics } = require("./utils/metrics");

const bookingRoutes = require("./routes/bookingRoutes");
const routesRoutes = require("./routes/routesRoutes");

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(cors());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(requestLogger);

app.use("/api/bookings", bookingRoutes);
app.use("/api/routes", routesRoutes);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/metrics", (req, res) => {
  const metrics = getMetrics();
  res.json(metrics);
});

app.use(express.static(path.join(__dirname, "../frontend", "dist")));
app.use(express.static(path.join(__dirname, "../frontend", "public")));

app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) {
    return next();
  }
  res.sendFile(path.join(__dirname, "../frontend", "dist", "index.html"));
});

app.use(notFound);

app.use(errorHandler);

async function start() {
  try {
    await connectDB();

    try {
      await connectRedis();
      logger.info("redis_connected");
    } catch (redisErr) {
      logger.warn("redis_unavailable", {
        err: redisErr.message,
        note: "Continuing without Redis. Caching and locking features will be disabled.",
      });
      console.log("⚠️  Redis unavailable - continuing without caching");
    }

    app.listen(env.PORT, () => {
      logger.info("server_started", { port: env.PORT, nodeEnv: env.NODE_ENV });
      console.log(`🚀 Server running on http://localhost:${env.PORT}`);
    });
  } catch (err) {
    logger.error("startup_failed", { err });
    process.exit(1);
  }
}

start();
