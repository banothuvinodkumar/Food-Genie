module.exports = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  let status = err.statusCode || err.status || 500;
  let message = err.message || "Internal server error";
  if (err.type === "entity.too.large") {
    status = 413;
    message = "Request too large. Choose an avatar image of 5 MB or smaller.";
  } else if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors).map((value) => value.message).join(". ");
  } else if (err.name === "CastError") {
    status = 400;
    message = "Invalid resource ID";
  } else if (err.code === 11000) {
    status = 409;
    message = "This record already exists. Please use a different email or name.";
  } else if (["JsonWebTokenError", "TokenExpiredError"].includes(err.name)) {
    status = 401;
    message = "Your session has expired. Please log in again.";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON request";
  }
  res.status(status).json({ success: false, message });
};
