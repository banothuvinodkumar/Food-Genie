const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "config/config.env") });
const app = require("./app");
const connectDatabase = require("./config/database");

const cloudinary = require("cloudinary");

//Handle Uncaught exceptions
process.on("uncaughtException", (err) => {
  console.log(`ERROR: ${err.stack}`);
  console.log("Shutting down server due to uncaught exception");
  process.exit(1);
});

// Setting up cloudinary configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

let server;
connectDatabase().then(async () => {
  const Restaurant = require("./models/restaurant");
  if (process.env.AUTO_SEED === "true" && /^foodproject_(dev|e2e)/.test(process.env.MONGODB_DATABASE || "") && await Restaurant.countDocuments() === 0) {
    await require("./services/catalogueService").seedCatalogue();
  }
  server = app.listen(process.env.PORT || 4000, () => {
    console.log(`Server started on PORT: ${process.env.PORT || 4000}`);
  });
}).catch(() => {
  console.error("Unable to connect to MongoDB. Check the database configuration and network access.");
  process.exit(1);
});

//Handle Unhandled Promise rejections
process.on("unhandledRejection", (err) => {
  console.log(`ERROR: ${err.message}`);
  console.log("Shutting down the server due to Unhandled Promise rejection");
  if (!server) process.exit(1);
  server.close(() => {
    process.exit(1);
  });
});
