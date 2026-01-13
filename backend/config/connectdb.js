const mongoose = require("mongoose");
const { env } = require("./env");
const { logger } = require("./logger");

async function connectdb({ retries = 20, delayMs = 3000 } = {}) {
  mongoose.set("strictQuery", true);

  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const connect = await mongoose.connect(env.MONGODB_URI, {
        maxPoolSize: 20,
      });
      logger.info("mongo_connected", {
        host: connect.connection.host,
        name: connect.connection.name,
      });
      return;
    } catch (err) {
      lastErr = err;
      logger.error("mongo_connect_error", { attempt, retries, err });
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  throw lastErr;
}

module.exports = connectdb;
