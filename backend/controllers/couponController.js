const Coupon = require('../models/couponModel');
const ErrorHandler = require('../utils/errorHandler');
const catchAsync = require('../middlewares/catchAsyncErrors');
exports.createCoupon = catchAsync(async (req, res) => res.status(201).json({ success: true, data: await Coupon.create(req.body) }));
exports.getCoupon = catchAsync(async (req, res) => res.json({ success: true, data: await Coupon.find({ expire: { $gt: new Date() } }) }));
exports.updateCoupon = catchAsync(async (req, res) => {
  const data = await Coupon.findByIdAndUpdate(req.params.couponId, req.body, { new: true, runValidators: true });
  if (!data) throw new ErrorHandler('Coupon not found', 404);
  res.json({ success: true, data });
});
exports.deleteCoupon = catchAsync(async (req, res) => {
  if (!await Coupon.findByIdAndDelete(req.params.couponId)) throw new ErrorHandler('Coupon not found', 404);
  res.status(204).end();
});
exports.couponValidate = catchAsync(async (req, res) => {
  if (typeof req.body.couponCode !== 'string' || !req.body.couponCode.trim()) throw new ErrorHandler('Enter a coupon code', 400);
  const cart = await require('../services/orderService').snapshot(req.user.id, null, req.body.couponCode);
  res.json({ success: true, data: { couponName: cart.couponCode, discount: cart.discountPrice, finalTotal: cart.finalTotal } });
});
