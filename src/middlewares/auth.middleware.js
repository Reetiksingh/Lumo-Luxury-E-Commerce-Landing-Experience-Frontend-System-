const ApiError = require("../utils/api-error.util");
const { verifyAccessToken } = require("../utils/token.util");

function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(
      new ApiError(401, "AUTH_TOKEN_MISSING", "Authorization token is required.")
    );
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = verifyAccessToken(token);

    if (payload.type !== "access") {
      throw new ApiError(401, "AUTH_TOKEN_INVALID", "Invalid access token.");
    }

    req.user = {
      id: payload.sub,
      role: payload.role
    };

    return next();
  } catch (error) {
    return next(
      error.isOperational
        ? error
        : new ApiError(401, "AUTH_TOKEN_INVALID", "Invalid or expired access token.")
    );
  }
}

function authorizeRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, "AUTH_REQUIRED", "Authentication is required."));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, "FORBIDDEN", "You do not have access to this resource."));
    }

    return next();
  };
}

module.exports = {
  authenticate,
  authorizeRoles
};
