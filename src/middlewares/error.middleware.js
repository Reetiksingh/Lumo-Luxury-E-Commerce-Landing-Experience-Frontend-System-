const logger = require("../config/logger");

function errorHandler(error, req, res, _next) {
  const statusCode = error.statusCode || 500;
  const code = error.code || "INTERNAL_SERVER_ERROR";
  const message =
    statusCode >= 500 ? "Something went wrong. Please try again later." : error.message;

  logger.error(
    {
      err: error,
      path: req.originalUrl,
      method: req.method,
      requestId: req.id
    },
    "Request failed"
  );

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      details: error.details || null
    }
  });
}

module.exports = errorHandler;
