let client;
exports.getClient = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    const ErrorHandler = require("../utils/errorHandler");
    throw new ErrorHandler("Online payment is unavailable. Please choose cash on delivery.", 503);
  }
  if (!client) client = require("stripe")(process.env.STRIPE_SECRET_KEY);
  return client;
};
