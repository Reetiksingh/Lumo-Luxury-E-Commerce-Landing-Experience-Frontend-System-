const ApiError = require("../utils/api-error.util");

function requireIdempotencyKey(req, _res, next) {
  const key = req.header("Idempotency-Key");

  if (!key) {
    return next(
      new ApiError(
        400,
        "IDEMPOTENCY_KEY_REQUIRED",
        "Idempotency-Key header is required for order creation."
      )
    );
  }

  req.idempotencyKey = key;
  return next();
}

module.exports = requireIdempotencyKey;
