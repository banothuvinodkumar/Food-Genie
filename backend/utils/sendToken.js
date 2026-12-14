const sendToken = (user, statusCode, res) => {
  const token = user.getJWTToken();
  res.cookie("jwt", token, {
    expires: new Date(Date.now() + (Number(process.env.JWT_EXPIRES_TIME) || 7) * 86400000),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV?.toLowerCase() === "production",
  });
  user.password = undefined;
  user.passwordConfirm = undefined;
  res.status(statusCode).json({ success: true, data: { user } });
};
module.exports = sendToken;
