const Order = require("../models/order");
const Checkout = require("../models/checkout");
const orderService = require("./orderService");
const stripe = require("./stripeClient");
const ErrorHandler = require("../utils/errorHandler");
exports.finalize = async (user, sessionId, suppliedPayment) => {
  const existing = await Order.findOne({ checkoutSessionId: sessionId, user: user.id });
  if (existing) return existing;
  const checkout = await Checkout.findOne({ sessionId, user: user.id }).lean();
  if (!checkout) throw new ErrorHandler("Checkout session not found", 404);
  if (checkout.status === "refunded") throw new ErrorHandler("This payment was refunded. Please start a new checkout.", 400);
  const payment = suppliedPayment || await stripe.getClient().checkout.sessions.retrieve(sessionId);
  if (payment.payment_status !== "paid" || payment.status !== "complete") throw new ErrorHandler("Payment has not completed", 400);
  if (payment.client_reference_id !== user.id || payment.amount_total !== Math.round(checkout.finalTotal * 100) || payment.currency !== "inr") throw new ErrorHandler("Payment does not match this order", 400);
  const shipping = payment.shipping_details || payment.collected_information?.shipping_details;
  const address = shipping?.address;
  if (!address) throw new ErrorHandler("Delivery address is missing from checkout", 400);
  const deliveryInfo = {
    address: [address.line1, address.line2].filter(Boolean).join(", "),
    city: address.city, postalCode: address.postal_code, country: address.country,
    phoneNo: payment.customer_details?.phone || user.phoneNumber,
  };
  try {
    return await orderService.place({ userId: user.id, deliveryInfo, paymentMethod: "stripe", paymentInfo: { id: payment.payment_intent, status: "paid" }, checkoutSessionId: sessionId, purchase: checkout });
  } catch (error) {
    if (error.statusCode === 409) {
      await stripe.getClient().refunds.create({ payment_intent: payment.payment_intent }, { idempotencyKey: "stock-refund-" + sessionId });
      await Checkout.updateOne({ sessionId }, { status: "refunded" });
      throw new ErrorHandler("Stock changed during checkout. Your payment has been refunded. Please update your cart.", 409);
    }
    throw error;
  }
};
