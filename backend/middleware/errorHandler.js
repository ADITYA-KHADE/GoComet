const { logger } = require("../config/logger");
const { trackError } = require("../utils/metrics");

function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode && Number.isInteger(err.statusCode) ? err.statusCode : 500;
  const code = err.code || (statusCode === 500 ? "INTERNAL_ERROR" : "ERROR");

  logger.error("http_error", {
    requestId: req.requestId,
    code,
    statusCode,
    message: err.message,
    details: err.details,
    stack: err.stack,
  });

  trackError(code);

  res.status(statusCode).json({
    error: {
      code,
      message: err.message || "Internal Server Error",
      details: err.details,
      request_id: req.requestId,
    },
  });
}

module.exports = { errorHandler };

