const mongoose = require("mongoose");
module.exports = mongoose.model("OrderActivity", new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, index: true },
  actor: { type: String, enum: ["system", "admin"], required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  actions: [String],
  previousStatus: String,
  status: String,
  createdAt: { type: Date, default: Date.now },
}));
