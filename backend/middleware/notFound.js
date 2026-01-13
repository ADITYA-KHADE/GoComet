const { AppError } = require("../utils/errors");

function notFound(req, res, next) {
  next(
    new AppError("Route not found", {
      statusCode: 404,
      code: "NOT_FOUND",
      details: { method: req.method, path: req.originalUrl },
    })
  );
}

module.exports = { notFound };

