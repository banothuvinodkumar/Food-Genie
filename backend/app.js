const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "config/config.env") });
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const app = express();
// Vercel imports this app directly; server.js is used for local/Render startup.
if (process.env.VERCEL) {
  app.use((req, res, next) => {
    require("./config/database")().then(() => next()).catch(() => {
      res.status(503).json({ success: false, message: "Database unavailable. Please try again shortly." });
    });
  });
}
const allowedOrigins = [process.env.FRONTEND_URL, "http://localhost:5173", "http://127.0.0.1:5173"].filter(Boolean);
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.post("/api/v1/payment/webhook", express.raw({ type: "application/json" }), require("./controllers/paymentController").webhook);
app.use(express.json({ limit: "8mb" }));
app.use(express.urlencoded({ extended: true, limit: "8mb" }));
app.use(cookieParser());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.get("/api/v1/health", (req, res) => res.json({ success: true }));
app.use("/api/v1/eats", require("./routes/foodItem"));
app.use("/api/v1/eats/menus", require("./routes/menu"));
app.use("/api/v1/eats/stores", require("./routes/restaurant"));
app.use("/api/v1/eats/orders", require("./routes/order"));
app.use("/api/v1/users", require("./routes/auth"));
app.use("/api/v1", require("./routes/payment"));
app.use("/api/v1/coupon", require("./routes/couponRoutes"));
app.use("/api/v1/eats/cart", require("./routes/cart"));
app.use("/api/v1/ai", require("./routes/ai.routes"));
app.use("/api/v1/admin", require("./routes/admin"));
if (!process.env.VERCEL && process.env.SERVE_FRONTEND !== "false") {
  const frontend = path.join(__dirname, "../frontend/dist");
  app.use(express.static(frontend));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(frontend, "index.html"), (error) => { if (error) next(); });
  });
}
app.use((req, res) => res.status(404).json({ success: false, message: "Page or API endpoint not found" }));
app.use(require("./middlewares/errors"));
module.exports = app;
