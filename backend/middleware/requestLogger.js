const { randomUUID } = require("crypto");
const { logger } = require("../config/logger");
const { trackRequest } = require("../utils/metrics");

function requestLogger(req, res, next) {
  const reqId = req.headers["x-request-id"] || randomUUID();
  req.requestId = reqId;

  const start = process.hrtime.bigint();

  res.setHeader("x-request-id", reqId);

  res.on("finish", () => {
    const durMs = Number(process.hrtime.bigint() - start) / 1e6;
    const durationRounded = Math.round(durMs * 1000) / 1000;

    logger.info("http_request", {
      requestId: reqId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: durationRounded,
      ip: req.ip,
    });

    trackRequest(req.method, req.route?.path || req.path, res.statusCode, durationRounded);
  });

  next();
}

module.exports = { requestLogger };

