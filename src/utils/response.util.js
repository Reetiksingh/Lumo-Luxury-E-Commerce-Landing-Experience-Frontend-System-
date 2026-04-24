function sendSuccess(res, { statusCode = 200, data = null, meta = null }) {
  return res.status(statusCode).json({
    success: true,
    data,
    meta
  });
}

module.exports = {
  sendSuccess
};
