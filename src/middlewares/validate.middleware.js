const ApiError = require("../utils/api-error.util");

function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
      headers: req.headers
    });

    if (!result.success) {
      return next(
        new ApiError(
          400,
          "VALIDATION_ERROR",
          "Request validation failed.",
          result.error.flatten()
        )
      );
    }

    req.body = result.data.body;
    req.query = result.data.query;
    req.params = result.data.params;
    req.validatedHeaders = result.data.headers;
    return next();
  };
}

module.exports = validate;
