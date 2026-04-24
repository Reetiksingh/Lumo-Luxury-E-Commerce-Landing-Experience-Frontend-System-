const ApiError = require("../utils/api-error.util");

function notFoundHandler(req, _res, next) {
  next(new ApiError(404, "ROUTE_NOT_FOUND", `Route ${req.originalUrl} does not exist.`));
}

module.exports = notFoundHandler;
