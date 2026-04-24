const rateLimit = require("express-rate-limit");

const baseConfig = {
  standardHeaders: true,
  legacyHeaders: false
};

const apiLimiter = rateLimit({
  ...baseConfig,
  windowMs: 60 * 1000,
  limit: 300
});

const authLimiter = rateLimit({
  ...baseConfig,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: {
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many authentication attempts. Please try again later."
    }
  }
});

const orderLimiter = rateLimit({
  ...baseConfig,
  windowMs: 60 * 1000,
  limit: 30,
  message: {
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many order attempts. Please slow down."
    }
  }
});

module.exports = {
  apiLimiter,
  authLimiter,
  orderLimiter
};
