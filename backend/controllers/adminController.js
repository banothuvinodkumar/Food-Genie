const User = require("../models/user");
const Restaurant = require("../models/restaurant");
const FoodItem = require("../models/foodItem");
const Order = require("../models/order");
const Activity = require("../models/orderActivity");
const Recommendation = require("../models/recommendation");
const Coupon = require("../models/couponModel");
const metadata = require("../data/dishMetadata");
const catchAsync = require("../middlewares/catchAsyncErrors");
const ErrorHandler = require("../utils/errorHandler");
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
exports.summary = catchAsync(async (req, res) => {
  const since = new Date(Date.now() - 7 * 86400000);
  const [users, restaurants, offers, totals, statuses, daily, popular, automaticOrders, manualUpdates, recommendations, inventory] = await Promise.all([
    User.countDocuments({ role: "user" }), Restaurant.countDocuments({ isActive: { $ne: false } }), Coupon.countDocuments({ expire: { $gt: new Date() } }),
    Order.aggregate([{ $group: { _id: null, orders: { $sum: 1 }, orderedValue: { $sum: "$finalTotal" }, collectedRevenue: { $sum: { $cond: [{ $eq: ["$paymentInfo.status", "paid"] }, "$finalTotal", 0] } }, pendingCOD: { $sum: { $cond: [{ $and: [{ $eq: ["$paymentMethod", "cod"] }, { $ne: ["$paymentInfo.status", "paid"] }] }, "$finalTotal", 0] } } } }]),
    Order.aggregate([{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } }, orders: { $sum: 1 }, collectedRevenue: { $sum: { $cond: [{ $eq: ["$paymentInfo.status", "paid"] }, "$finalTotal", 0] } } } }, { $sort: { _id: 1 } }]),
    Order.aggregate([{ $unwind: "$orderItems" }, { $group: { _id: "$orderItems.name", units: { $sum: "$orderItems.quantity" } } }, { $sort: { units: -1, _id: 1 } }, { $limit: 5 }]),
    Activity.countDocuments({ actor: "system", actions: "order_accepted" }), Activity.countDocuments({ actor: "admin" }),
    Recommendation.aggregate([{ $group: { _id: "$engine", requests: { $sum: 1 } } }]),
    FoodItem.aggregate([{ $lookup: { from: "restaurants", localField: "restaurant", foreignField: "_id", as: "store" } }, { $unwind: "$store" }, { $match: { "store.isActive": { $ne: false }, stock: { $lte: 5 } } }, { $count: "count" }]),
  ]);
  const overview = totals[0] || { orders: 0, orderedValue: 0, collectedRevenue: 0, pendingCOD: 0 };
  delete overview._id;
  res.json({ success: true, overview: { ...overview, customers: users, restaurants, activeOffers: offers, lowStockItems: inventory[0]?.count || 0, automaticOrders, manualUpdates }, statuses, daily, popular, recommendations, timezone: "Asia/Kolkata", measurementNote: "Automation counters reflect recorded events after tracking was enabled. No manual-time reduction percentage has been measured." });
});
exports.inventory = catchAsync(async (req, res) => {
  const stores = await Restaurant.find({ isActive: { $ne: false } }).select("name");
  const query = { restaurant: { $in: stores.map((store) => store._id) } };
  if (typeof req.query.search === "string" && req.query.search.trim()) query.name = { $regex: escape(req.query.search.trim().slice(0, 100)), $options: "i" };
  if (req.query.lowStock === "true") query.stock = { $lte: 5 };
  const items = await FoodItem.find(query).sort("stock name").populate("restaurant", "name").lean();
  res.json({ success: true, items: items.map((food) => ({ ...food, ...metadata.resolve(food) })), cuisines: metadata.cuisines });
});
exports.updateInventory = catchAsync(async (req, res) => {
  const allowed = {};
  if (req.body.stock !== undefined) {
    if (!Number.isInteger(req.body.stock) || req.body.stock < 0 || req.body.stock > 100000) throw new ErrorHandler("Stock must be a whole number between 0 and 100000", 400);
    allowed.stock = req.body.stock;
  }
  if (req.body.price !== undefined) {
    if (typeof req.body.price !== "number" || !Number.isFinite(req.body.price) || req.body.price < 0 || req.body.price > 100000) throw new ErrorHandler("Enter a valid price", 400);
    allowed.price = Math.round(req.body.price * 100) / 100;
  }
  for (const [field, values] of Object.entries({ dietaryType: ["vegetarian", "non-vegetarian", "unknown"], spiceLevel: ["mild", "medium", "hot", "unknown"], cuisine: metadata.cuisines })) {
    if (req.body[field] !== undefined) {
      if (!values.includes(req.body[field])) throw new ErrorHandler("Invalid " + field, 400);
      allowed[field] = req.body[field];
    }
  }
  if (!Object.keys(allowed).length) throw new ErrorHandler("No inventory fields supplied", 400);
  const item = await FoodItem.findByIdAndUpdate(req.params.id, { $set: allowed }, { new: true, runValidators: true }).populate("restaurant", "name");
  if (!item) throw new ErrorHandler("Food item not found", 404);
  res.json({ success: true, item: { ...item.toObject(), ...metadata.resolve(item) } });
});
exports.users = catchAsync(async (req, res) => {
  const users = await User.find().sort("-createdAt").select("name email role createdAt").lean();
  const counts = await Order.aggregate([{ $group: { _id: "$user", orders: { $sum: 1 } } }]);
  const lookup = new Map(counts.map((item) => [String(item._id), item.orders]));
  res.json({ success: true, users: users.map((user) => ({ ...user, orders: lookup.get(String(user._id)) || 0 })) });
});
exports.updateRole = catchAsync(async (req, res) => {
  if (!["user", "admin"].includes(req.body.role)) throw new ErrorHandler("Choose user or admin", 400);
  if (req.params.id === req.user.id) throw new ErrorHandler("You cannot change your own role", 400);
  const user = await User.findByIdAndUpdate(req.params.id, { $set: { role: req.body.role } }, { new: true, runValidators: true }).select("name email role createdAt");
  if (!user) throw new ErrorHandler("User not found", 404);
  res.json({ success: true, user });
});
exports.offers = catchAsync(async (req, res) => res.json({ success: true, offers: await Coupon.find().sort("-expire") }));
exports.activity = catchAsync(async (req, res) => {
  const query = req.query.orderId ? { order: req.query.orderId } : {};
  const events = await Activity.find(query).sort("-createdAt").limit(100).populate("user", "name").populate("order", "orderStatus finalTotal").lean();
  res.json({ success: true, events });
});
