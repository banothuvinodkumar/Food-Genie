const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema({
  couponName: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  },
  subTitle: {
    type: "String",
    required: true,
  },
  minAmount: {
    type: Number,
    min: 0,
    required: true,
  },
  maxDiscount: {
    type: Number,
    min: 0,
  },
  discount: {
    type: Number,
    min: 0,
    max: 100,
    required: true,
  },
  details: {
    type: String,
    required: true,
  },
  expire: {
    type: Date,
    required: true,
  },
});

module.exports = mongoose.model("coupon", couponSchema);
