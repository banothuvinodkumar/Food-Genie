const mongoose = require("mongoose");
module.exports = mongoose.model("Recommendation", new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  engine: { type: String, enum: ["groq", "rules"], required: true },
  candidateCount: Number,
  items: [{ food: { type: mongoose.Schema.Types.ObjectId, ref: "FoodItem" }, reason: String }],
  createdAt: { type: Date, default: Date.now, index: { expires: "90d" } },
}));
