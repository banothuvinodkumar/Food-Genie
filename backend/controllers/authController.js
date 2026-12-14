const User = require("../models/user");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const ErrorHandler = require("../utils/errorHandler");
const Email = require("../utils/email");
const catchAsync = require("../middlewares/catchAsyncErrors");
const sendToken = require("../utils/sendToken");
const { saveAvatar } = require("../services/avatar");

exports.signup = catchAsync(async (req, res) => {
  const { name, email, password, passwordConfirm, phoneNumber } = req.body;
  // Validate user fields before storing an image.
  const user = new User({ name, email: email?.trim().toLowerCase(), password, passwordConfirm, phoneNumber });
  await user.validate();
  if (await User.exists({ email: user.email })) throw new ErrorHandler("An account with this email already exists", 409);
  user.avatar = await saveAvatar(req.body.avatar);
  await user.save();
  sendToken(user, 201, res);
});
exports.login = catchAsync(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new ErrorHandler("Please enter email and password", 400);
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
  if (!user || !await user.correctPassword(password, user.password)) throw new ErrorHandler("Invalid email or password", 401);
  sendToken(user, 200, res);
});
exports.protect = catchAsync(async (req, res, next) => {
  const token = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7) : req.cookies.jwt;
  if (!token) throw new ErrorHandler("Please log in to continue", 401);
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decoded.id);
  if (!user || user.changedPasswordAfter(decoded.iat)) throw new ErrorHandler("Please log in again", 401);
  req.user = user;
  next();
});
exports.getUserProfile = (req, res) => res.json({ success: true, user: req.user });
exports.getPreferences = (req, res) => res.json({ success: true, preferences: require("../services/preferences").validate(req.user.preferences?.toObject?.() || req.user.preferences || {}) });
exports.updatePreferences = catchAsync(async (req, res) => {
  const preferences = require("../services/preferences").validate(req.body);
  await User.updateOne({ _id: req.user.id }, { $set: { preferences } }, { runValidators: true });
  res.json({ success: true, preferences });
});
exports.updateProfile = catchAsync(async (req, res) => {
  const updates = { name: req.body.name, email: req.body.email?.trim().toLowerCase() };
  if (req.body.avatar) updates.avatar = await saveAvatar(req.body.avatar);
  const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true, runValidators: true });
  res.json({ success: true, user });
});
exports.updatePassword = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id).select("+password");
  if (!await user.correctPassword(req.body.oldPassword, user.password)) throw new ErrorHandler("Old password is incorrect", 400);
  user.password = req.body.newPassword;
  user.passwordConfirm = req.body.newPasswordConfirm;
  await user.save();
  sendToken(user, 200, res);
});
exports.forgotPassword = catchAsync(async (req, res) => {
  const user = await User.findOne({ email: req.body.email?.trim().toLowerCase() });
  if (user) {
    const token = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });
    try {
      await new Email(user, (process.env.FRONTEND_URL || "http://localhost:5173") + "/users/resetPassword/" + token).sendPasswordReset();
    } catch {
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });
      throw new ErrorHandler("Unable to send the reset email. Please try again later.", 503);
    }
  }
  res.json({ success: true, message: "If this email is registered, a password reset link has been sent." });
});
exports.resetPassword = catchAsync(async (req, res) => {
  const user = await User.findOne({
    passwordResetToken: crypto.createHash("sha256").update(req.params.token).digest("hex"),
    passwordResetExpires: { $gt: Date.now() },
  });
  if (!user) throw new ErrorHandler("Reset link is invalid or has expired", 400);
  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  sendToken(user, 200, res);
});
exports.logout = (req, res) => {
  res.clearCookie("jwt", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV?.toLowerCase() === "production" });
  res.json({ success: true });
};
