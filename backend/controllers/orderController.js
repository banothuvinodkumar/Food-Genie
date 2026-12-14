const Order = require("../models/order");
const service = require("../services/orderService");
const catchAsync = require("../middlewares/catchAsyncErrors");
const ErrorHandler = require("../utils/errorHandler");

exports.newOrder = catchAsync(async (req, res) => {
  if (req.body.session_id) {
    const order = await require("../services/checkoutService").finalize(req.user, req.body.session_id);
    return res.status(201).json({ success: true, order });
  }
  if (req.body.paymentMethod !== "cod") throw new ErrorHandler("Choose cash on delivery or complete online payment", 400);
  const key = req.body.idempotencyKey;
  if (typeof key !== "string" || !/^[a-zA-Z0-9_-]{16,100}$/.test(key)) throw new ErrorHandler("A valid checkout reference is required", 400);
  const order = await service.place({
    userId: req.user.id, deliveryInfo: req.body.deliveryInfo, paymentMethod: "cod",
    paymentInfo: { status: "pending" }, idempotencyKey: key, couponCode: req.body.couponCode,
  });
  res.status(201).json({ success: true, order });
});
exports.getSingleOrder = catchAsync(async (req, res) => {
  const query = { _id: req.params.id, ...(req.user.role === "admin" ? {} : { user: req.user.id }) };
  const order = await Order.findOne(query).populate("user", "name email").populate("restaurant", "name address");
  if (!order) throw new ErrorHandler("Order not found", 404);
  res.json({ success: true, order });
});
exports.myOrders = catchAsync(async (req, res) => {
  const orders = await Order.find({ user: req.user.id }).sort("-createdAt").populate("restaurant", "name").populate("user", "name email");
  res.json({ success: true, orders });
});
exports.allOrders = catchAsync(async (req, res) => {
  const orders = await Order.find().sort("-createdAt").populate("restaurant", "name").populate("user", "name email");
  res.json({ success: true, orders });
});
exports.updateStatus = catchAsync(async (req, res) => {
  const statuses = ['Processing', 'Preparing', 'Out for delivery', 'Delivered'];
  if (!statuses.includes(req.body.status)) throw new ErrorHandler('Invalid order status', 400);
  let result;
  await require('mongoose').connection.transaction(async (session) => {
    const order = await Order.findById(req.params.id).session(session);
    if (!order) throw new ErrorHandler('Order not found', 404);
    const previousStatus = order.orderStatus;
    if (previousStatus === req.body.status) { result = order; return; }
    if (order.orderStatus === 'Cancelled' || statuses.indexOf(req.body.status) < statuses.indexOf(order.orderStatus)) throw new ErrorHandler('Order status cannot move backwards', 400);
    order.orderStatus = req.body.status;
    if (order.orderStatus === 'Delivered') {
      order.deliveredAt = new Date();
      if (order.paymentMethod === 'cod') { order.paymentInfo.status = 'paid'; order.paidAt ||= new Date(); }
    }
    await order.save({ session });
    await require('../models/orderActivity').create([{ order: order._id, user: req.user.id, actor: 'admin', actions: ['status_updated'], previousStatus, status: order.orderStatus }], { session });
    result = order;
  });
  res.json({ success: true, order: result });
});
