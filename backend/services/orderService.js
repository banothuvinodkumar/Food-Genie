const mongoose = require("mongoose");
const Cart = require("../models/cartModel");
const FoodItem = require("../models/foodItem");
const Order = require("../models/order");
const Restaurant = require("../models/restaurant");
const Checkout = require("../models/checkout");
const ErrorHandler = require("../utils/errorHandler");
const DELIVERY_CHARGE = 55;
exports.deliveryCharge = DELIVERY_CHARGE;
exports.snapshot = async (userId, session = null, couponCode) => {
  const cart = await Cart.findOne({ user: userId }).session(session).populate("items.foodItem");
  if (!cart?.items.length) throw new ErrorHandler("Your cart is empty", 400);
  if (!await Restaurant.exists({ _id: cart.restaurant, isActive: { $ne: false } }).session(session)) throw new ErrorHandler("Restaurant is no longer available", 400);
  const orderItems = cart.items.map(({ foodItem: food, quantity }) => {
    if (!food || String(food.restaurant) !== String(cart.restaurant)) throw new ErrorHandler("An item is no longer available. Please update your cart.", 400);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > food.stock) throw new ErrorHandler("Not enough stock for " + food.name, 409);
    return { fooditem: food._id, name: food.name, price: food.price, quantity, image: food.images[0]?.url || "/images/menu-food.png" };
  });
  const itemsPrice = Math.round(orderItems.reduce((total, item) => total + item.price * item.quantity, 0) * 100) / 100;
  let discountPrice = 0, appliedCode;
  if (couponCode) {
    if (typeof couponCode !== "string" || couponCode.length > 50) throw new ErrorHandler("Invalid coupon code", 400);
    const coupon = await require("../models/couponModel").findOne({ couponName: couponCode.trim().toUpperCase(), expire: { $gt: new Date() } }).session(session);
    if (!coupon) throw new ErrorHandler("Coupon is invalid or expired", 404);
    if (itemsPrice < coupon.minAmount) throw new ErrorHandler("Minimum order amount is " + coupon.minAmount, 400);
    discountPrice = Math.round(Math.min(itemsPrice * coupon.discount / 100, coupon.maxDiscount ?? Infinity, itemsPrice) * 100) / 100;
    appliedCode = coupon.couponName;
  }
  return { cartId: cart._id, restaurant: cart.restaurant, orderItems, itemsPrice, discountPrice, couponCode: appliedCode, deliveryCharge: DELIVERY_CHARGE, finalTotal: Math.round((itemsPrice + DELIVERY_CHARGE - discountPrice) * 100) / 100 };
};
exports.place = async ({ userId, deliveryInfo, paymentMethod, paymentInfo, idempotencyKey, checkoutSessionId, purchase, couponCode }) => {
  let result;
  const identity = checkoutSessionId ? { checkoutSessionId } : { user: userId, idempotencyKey };
  await mongoose.connection.transaction(async (session) => {
    const existing = await Order.findOne(identity).session(session);
    if (existing) {
      if (String(existing.user) !== String(userId)) throw new ErrorHandler("Order not found", 404);
      result = existing;
      return;
    }
    const data = purchase || await exports.snapshot(userId, session, couponCode);
    if (checkoutSessionId && await Checkout.exists({ sessionId: checkoutSessionId, status: "refunded" }).session(session)) throw new ErrorHandler("This payment was refunded. Please start a new checkout.", 400);
    const order = new Order({
      restaurant: data.restaurant, orderItems: data.orderItems, itemsPrice: data.itemsPrice,
      deliveryCharge: data.deliveryCharge, finalTotal: data.finalTotal,
      discountPrice: data.discountPrice || 0, couponCode: data.couponCode,
      user: userId, deliveryInfo, paymentMethod, paymentInfo, idempotencyKey, checkoutSessionId,
      ...(paymentInfo.status === "paid" ? { paidAt: new Date() } : {}),
    });
    await order.validate();
    for (const item of data.orderItems) {
      const updated = await FoodItem.updateOne(
        { _id: item.fooditem, restaurant: data.restaurant, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }, { session },
      );
      if (updated.modifiedCount !== 1) throw new ErrorHandler("Not enough stock for " + item.name, 409);
    }
    await order.save({ session });
    const actions = ["order_accepted", "inventory_deducted", paymentMethod === "stripe" ? "payment_verified" : "cod_recorded"];
    if (checkoutSessionId) await Checkout.updateOne({ sessionId: checkoutSessionId }, { status: "completed" }, { session });
    // Keep a cart that was changed in another tab after online checkout started.
    const cart = await Cart.findOne({ _id: data.cartId, user: userId }).session(session);
    if (cart && cart.items.length === data.orderItems.length && cart.items.every((item) =>
      data.orderItems.some((saved) => String(saved.fooditem) === String(item.foodItem) && saved.quantity === item.quantity))) {
      await cart.deleteOne({ session });
      actions.push("cart_cleared");
    }
    await require("../models/orderActivity").create([{ order: order._id, actor: "system", actions, status: "Processing" }], { session });
    result = order;
  });
  return result;
};
