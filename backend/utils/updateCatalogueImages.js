const path = require("node:path");
const fs = require("node:fs/promises");
require("dotenv").config({ path: path.join(__dirname, "../config/config.env") });
const mongoose = require("mongoose");
const connect = require("../config/database");
const Restaurant = require("../models/restaurant");
const FoodItem = require("../models/foodItem");
const { foodImage, restaurantImage } = require("../services/catalogueImages");
async function main() {
  try {
    await connect();
    const restaurants = await Restaurant.find({ isActive: { $ne: false } }).lean();
    const foods = await FoodItem.find({ restaurant: { $in: restaurants.map((item) => item._id) } }).lean();
    const changes = [];
    for (const [model, records, select] of [[Restaurant, restaurants, restaurantImage], [FoodItem, foods, foodImage]]) {
      for (const item of records) {
        const photo = select(item.name);
        if (!photo) throw new Error("No matching photo for " + item.name + "; no records were changed.");
        const file = path.resolve(__dirname, "../../frontend/public", "." + photo.url);
        if ((await fs.stat(file)).size < 512) throw new Error("Photo missing or empty for " + item.name);
        if (item.images?.[0]?.url !== photo.url) changes.push({ model, item, photo });
      }
    }
    const backup = path.resolve(__dirname, "../../artifacts/catalogue-images-before-" + Date.now() + ".json");
    await fs.mkdir(path.dirname(backup), { recursive: true });
    await fs.writeFile(backup, JSON.stringify(changes.map(({ model, item, photo }) => ({ collection: model.collection.name, id: item._id, name: item.name, before: item.images || [], after: [photo] })), null, 2));
    let updated = 0;
    for (const { model, item, photo } of changes) {
      const result = await model.updateOne({ _id: item._id, images: item.images }, { $set: { images: [photo] } });
      updated += result.modifiedCount;
    }
    console.log(JSON.stringify({ restaurants: restaurants.length, foodItems: foods.length, imagesUpdated: updated, backup }, null, 2));
  } finally { await mongoose.disconnect(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
