const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../config/config.env") });
const mongoose = require("mongoose");
const connect = require("../config/database");
const Restaurant = require("../models/restaurant");
require("../models/foodItem");
const Menu = require("../models/menu");
(async () => {
  try {
    await connect();
    const restaurants = await Restaurant.find({ isActive: { $ne: false } });
    let categories = 0, linkedFoodItems = 0;
    for (const restaurant of restaurants) {
      const documents = await Menu.find({ restaurant: restaurant.id }).populate("menu.items");
      const groups = documents.flatMap((document) => document.menu);
      const foods = groups.flatMap((group) => group.items).filter((food) => food && String(food.restaurant) === restaurant.id);
      if (!foods.length) throw new Error("No linked menu items for " + restaurant.name);
      categories += groups.length;
      linkedFoodItems += new Set(foods.map((food) => food.id)).size;
    }
    console.log("Catalogue verified:", { restaurants: restaurants.length, categories, linkedFoodItems });
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
})();
