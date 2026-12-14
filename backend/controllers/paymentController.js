const catchAsync = require("../middlewares/catchAsyncErrors");
const service = require("../services/orderService");
const Checkout = require("../models/checkout");
const stripe = require("../services/stripeClient");
const ErrorHandler = require("../utils/errorHandler");
exports.webhook = catchAsync(async (req, res) => {
  if (!process.env.STRIPE_WEBHOOK_SECRET) throw new ErrorHandler("Stripe webhook is not configured", 503);
  let event;
  try { event = stripe.getClient().webhooks.constructEvent(req.body, req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET); }
  catch { throw new ErrorHandler("Invalid webhook signature", 400); }
  if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type) && event.data.object.payment_status === "paid") {
    const payment = event.data.object;
    const user = await require("../models/user").findById(payment.client_reference_id);
    if (!user) throw new ErrorHandler("Checkout user not found", 404);
    try { await require("../services/checkoutService").finalize(user, payment.id, payment); }
    catch (error) { if (error.statusCode !== 409) throw error; }
  }
  res.json({ received: true });
});
exports.processPayment = catchAsync(async (req, res) => {
  const data = await service.snapshot(req.user.id, null, req.body?.couponCode);
  const origin = process.env.FRONTEND_URL || "http://localhost:5173";
  const payment = await stripe.getClient().checkout.sessions.create({
    client_reference_id: req.user.id,
    customer_email: req.user.email,
    phone_number_collection: { enabled: true },
    mode: "payment",
    shipping_address_collection: { allowed_countries: ["IN"] },
    line_items: data.discountPrice ? [{ price_data: { currency: "inr", unit_amount: Math.round((data.itemsPrice - data.discountPrice) * 100), product_data: { name: "Food order (" + data.couponCode + " applied)", description: data.orderItems.map((item) => item.quantity + " x " + item.name).join(", ").slice(0, 500) } }, quantity: 1 }] : data.orderItems.map((item) => ({
      price_data: {
        currency: "inr",
        product_data: { name: item.name, ...(/^https:\/\//.test(item.image) ? { images: [item.image] } : {}) },
        unit_amount: Math.round(item.price * 100),
      }, quantity: item.quantity,
    })),
    shipping_options: [{ shipping_rate_data: { display_name: "Delivery", type: "fixed_amount", fixed_amount: { amount: data.deliveryCharge * 100, currency: "inr" } } }],
    success_url: origin + "/success?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: origin + "/cart?payment=cancelled",
  });
  await Checkout.create({ ...data, user: req.user.id, sessionId: payment.id });
  res.json({ success: true, url: payment.url });
});
exports.sendStripApi = (req, res) => res.json({ stripeApiKey: process.env.STRIPE_API_KEY || "" });
