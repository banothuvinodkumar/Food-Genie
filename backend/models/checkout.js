const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant", required: true },
  cartId: mongoose.Schema.Types.ObjectId,
  orderItems: { type: [mongoose.Schema.Types.Mixed], required: true },
  itemsPrice: Number,
  deliveryCharge: Number,
  finalTotal: Number,
  discountPrice: { type: Number, default: 0 },
  couponCode: String,
  sessionId: { type: String, unique: true, required: true },
  status: { type: String, enum: ["open", "completed", "refunded"], default: "open" },
  createdAt: { type: Date, default: Date.now },
});
module.exports = mongoose.model("Checkout", schema);
