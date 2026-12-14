const Restaurant = require("../models/restaurant");
const FoodItem = require("../models/foodItem");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");
exports.getCount = catchAsync(async (req, res) => res.json({ count: await Restaurant.countDocuments({ isActive: { $ne: false } }) }));
exports.getAllRestaurants = catchAsync(async (req, res) => {
  const query = { isActive: { $ne: false } };
  const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
  if (keyword) query.name = { $regex: keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const sort = req.query.sortBy === "ratings" ? { ratings: -1 } : req.query.sortBy === "reviews" ? { numOfReviews: -1 } : { createdAt: 1 };
  const restaurants = await Restaurant.find(query).sort(sort);
  res.json({ success: true, count: restaurants.length, restaurants });
});
exports.getRestaurant = catchAsync(async (req, res) => {
  const data = await Restaurant.findOne({ _id: req.params.storeId, isActive: { $ne: false } });
  if (!data) throw new ErrorHandler("Restaurant not found", 404);
  res.json({ success: true, data });
});
exports.createRestaurant = catchAsync(async (req, res) => {
  const { name, address, isVeg, location, images } = req.body;
  const data = await Restaurant.create({ name, address, isVeg, location, images });
  res.status(201).json({ success: true, data });
});
exports.updateRestaurant = catchAsync(async (req, res) => {
  const changes = {};
  for (const [field, limit] of [["name", 100], ["address", 500]]) {
    if (req.body[field] !== undefined) {
      if (typeof req.body[field] !== "string" || !req.body[field].trim() || req.body[field].trim().length > limit) throw new ErrorHandler(`Enter a valid ${field} (up to ${limit} characters)`, 400);
      changes[field] = req.body[field].trim();
    }
  }
  if (req.body.isVeg !== undefined) {
    if (typeof req.body.isVeg !== "boolean") throw new ErrorHandler("Vegetarian status must be true or false", 400);
    changes.isVeg = req.body.isVeg;
  }
  if (req.body.location !== undefined) {
    const location = req.body.location;
    const coordinates = location?.coordinates;
    if (location?.type !== "Point" || !Array.isArray(coordinates) || coordinates.length !== 2 || coordinates.some((value) => typeof value !== "number" || !Number.isFinite(value)) || Math.abs(coordinates[0]) > 180 || Math.abs(coordinates[1]) > 90) throw new ErrorHandler("Enter valid longitude and latitude coordinates", 400);
    changes.location = { type: "Point", coordinates };
  }
  if (req.body.images !== undefined) {
    if (!Array.isArray(req.body.images) || !req.body.images.length || req.body.images.length > 5) throw new ErrorHandler("Provide between one and five restaurant images", 400);
    changes.images = req.body.images.map((image) => {
      if (typeof image?.url !== "string" || image.url.length > 2048) throw new ErrorHandler("Enter a valid restaurant image URL", 400);
      const url = image.url.trim();
      let valid = /^\/(images|uploads)\//.test(url);
      try { valid ||= ["http:", "https:"].includes(new URL(url).protocol); } catch { /* Local image paths are supported. */ }
      if (!valid) throw new ErrorHandler("Use a local image path or an HTTP/HTTPS image URL", 400);
      return { url, public_id: typeof image.public_id === "string" && image.public_id.trim() ? image.public_id.trim().slice(0, 200) : "restaurant-cover" };
    });
  }
  if (!Object.keys(changes).length) throw new ErrorHandler("No editable restaurant fields supplied", 400);
  const data = await Restaurant.findOneAndUpdate({ _id: req.params.storeId, isActive: { $ne: false } }, { $set: changes }, { new: true, runValidators: true });
  if (!data) throw new ErrorHandler("Restaurant not found", 404);
  res.json({ success: true, data });
});
exports.deleteRestaurant = catchAsync(async (req, res) => {
  const restaurant = await Restaurant.findByIdAndUpdate(req.params.storeId, { isActive: false }, { new: true });
  if (!restaurant) throw new ErrorHandler("Restaurant not found", 404);
  await FoodItem.updateMany({ restaurant: restaurant.id }, { stock: 0 });
  res.status(204).end();
});
