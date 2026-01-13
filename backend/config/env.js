const path = require("path");
const dotenv = require("dotenv");

// Loads env from repo root by default (where you run `npm start` from).
dotenv.config({ path: process.env.ENV_FILE || path.join(process.cwd(), ".env") });

function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT || 5000),

  MONGODB_URI: requireEnv("MONGODB_URI"),

  REDIS_URL: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  ROUTES_CACHE_TTL_SECONDS: Number(process.env.ROUTES_CACHE_TTL_SECONDS || 300),
  LOCK_TTL_MS: Number(process.env.LOCK_TTL_MS || 5000),

  LOG_LEVEL:
    process.env.LOG_LEVEL ||
    (process.env.NODE_ENV === "production" ? "info" : "debug"),
};

module.exports = { env };

