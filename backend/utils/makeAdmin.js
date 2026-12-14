const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../config/config.env") });
const mongoose = require("mongoose");
const connect = require("../config/database");
const User = require("../models/user");
(async () => {
  try {
    const email = process.argv[2]?.trim().toLowerCase();
    if (!email) throw new Error("Usage: node backend/utils/makeAdmin.js your-email@example.com");
    await connect();
    const user = await User.findOneAndUpdate({ email }, { role: "admin" }, { new: true });
    if (!user) throw new Error("Register this user before granting admin access");
    console.log("Admin access granted to", user.email);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
})();
