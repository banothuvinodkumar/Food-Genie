const mongoose = require("mongoose");
const orderSchema = new mongoose.Schema({
  deliveryInfo: {
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    phoneNo: { type: String, required: true, match: [/^[0-9+() -]{7,20}$/, "Enter a valid phone number"] },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, default: "IN" },
  },
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  orderItems: [{
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    image: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    fooditem: { type: mongoose.Schema.Types.ObjectId, ref: "FoodItem", required: true },
  }],
  paymentMethod: { type: String, enum: ["cod", "stripe"], default: "stripe" },
  paymentInfo: { id: String, status: String },
  paidAt: Date,
  itemsPrice: { type: Number, required: true, min: 0 },
  taxPrice: { type: Number, default: 0 },
  deliveryCharge: { type: Number, default: 55 },
  finalTotal: { type: Number, required: true, min: 0 },
  discountPrice: { type: Number, default: 0, min: 0 },
  couponCode: String,
  orderStatus: { type: String, enum: ["Processing", "Preparing", "Out for delivery", "Delivered", "Cancelled"], default: "Processing" },
  deliveredAt: Date,
  createdAt: { type: Date, default: Date.now },
  idempotencyKey: String,
  checkoutSessionId: String,
});
orderSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } });
orderSchema.index({ checkoutSessionId: 1 }, { unique: true, partialFilterExpression: { checkoutSessionId: { $type: "string" } } });
module.exports = mongoose.model("Order", orderSchema);
