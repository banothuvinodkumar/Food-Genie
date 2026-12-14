const FoodItem = require("../models/foodItem");
const Restaurant = require("../models/restaurant");
const Menu = require("../models/menu");
const Order = require("../models/order");
const Recommendation = require("../models/recommendation");
const metadata = require("../data/dishMetadata");
const preferences = require("./preferences");
const provider = require("./recommendationProvider");
const ErrorHandler = require("../utils/errorHandler");
exports.recommend = async (user, body) => {
  if (body.query !== undefined && (typeof body.query !== "string" || body.query.length > 300)) throw new ErrorHandler("Describe your craving in 300 characters or fewer", 400);
  const query = body.query?.trim() || "";
  const filters = preferences.validate({ ...(user.preferences?.toObject?.() || user.preferences || {}), ...(body.preferences || {}) });
  const restaurants = await Restaurant.find({ isActive: { $ne: false } }).select("name isVeg").lean();
  const stores = new Map(restaurants.map((store) => [String(store._id), store]));
  const menus = await Menu.find({ restaurant: { $in: restaurants.map((store) => store._id) } }).select("menu.items").lean();
  const ids = [...new Set(menus.flatMap((menu) => menu.menu.flatMap((group) => group.items.map(String))))];
  const [foods, history] = await Promise.all([
    FoodItem.find({ _id: { $in: ids }, restaurant: { $in: restaurants.map((store) => store._id) }, stock: { $gt: 0 }, price: { $lte: filters.maxPrice } }).lean(),
    Order.find({ user: user._id, orderStatus: { $ne: "Cancelled" } }).sort("-createdAt").limit(10).select("orderItems.fooditem").lean(),
  ]);
  const orderedIds = new Set(history.flatMap((order) => order.orderItems.map((item) => String(item.fooditem))));
  const favourites = [...new Set(foods.filter((food) => orderedIds.has(String(food._id))).map((food) => metadata.resolve(food).cuisine))];
  const words = query.toLowerCase().split(/\W+/).filter((word) => word.length > 2);
  const candidates = foods.map((food) => ({ ...food, ...metadata.resolve(food) }))
    .filter((food) => filters.diet === "any" || food.dietaryType === filters.diet)
    .filter((food) => filters.spiceLevel === "any" || food.spiceLevel === filters.spiceLevel)
    .filter((food) => !filters.cuisines.length || filters.cuisines.includes(food.cuisine))
    .map((food) => {
      const text = [food.name, food.category, food.description, food.cuisine].join(" ").toLowerCase();
      const score = words.reduce((sum, word) => sum + (text.includes(word) ? 5 : 0), 0) + (favourites.includes(food.cuisine) ? 2 : 0) + (food.ratings || 0);
      return { food, score };
    }).sort((a, b) => b.score - a.score || a.food.price - b.food.price).slice(0, 40).map(({ food }) => food);
  let engine = "rules", providerStatus = "unavailable", chosen = [];
  if (candidates.length) {
    try {
      const result = await provider.rank({ query, preferences: filters, favourites, candidates: candidates.map((food) => ({ id: String(food._id), name: food.name, cuisine: food.cuisine, diet: food.dietaryType, spiceLevel: food.spiceLevel, price: food.price, description: food.description.slice(0, 180) })) });
      const seen = new Set();
      chosen = (Array.isArray(result.recommendations) ? result.recommendations : []).filter((entry) => {
        if (typeof entry.id !== "string" || !candidates.some((food) => String(food._id) === entry.id) || seen.has(entry.id) || typeof entry.reason !== "string" || !entry.reason.trim()) return false;
        seen.add(entry.id); return true;
      }).slice(0, 6).map((entry) => ({ id: entry.id, reason: entry.reason.trim().slice(0, 240) }));
      if (chosen.length) { engine = "groq"; providerStatus = "available"; }
    } catch { /* Keep ordering usable and label the non-AI fallback honestly. */ }
    if (!chosen.length) chosen = candidates.slice(0, 6).map((food) => ({ id: String(food._id), reason: "Within your dish budget" + (filters.diet !== "any" ? ", matches your " + filters.diet + " preference" : "") + (favourites.includes(food.cuisine) ? ", and from a cuisine you ordered before." : ".") }));
  }
  const items = chosen.map((entry) => {
    const food = candidates.find((food) => String(food._id) === entry.id);
    return { ...entry, food: { _id: food._id, name: food.name, price: food.price, description: food.description, images: food.images, stock: food.stock, dietaryType: food.dietaryType, spiceLevel: food.spiceLevel, cuisine: food.cuisine, restaurant: stores.get(String(food.restaurant)) } };
  });
  // Store operational facts only, not the free-text prompt or personal order history.
  await Recommendation.create({ user: user._id, engine, candidateCount: candidates.length, items: items.map((entry) => ({ food: entry.id, reason: entry.reason })) });
  return { engine, providerStatus, preferences: filters, personalized: favourites.length > 0, items, message: items.length ? engine === "groq" ? "AI-ranked picks from available menus." : "AI is unavailable right now. Showing catalogue matches for your preferences." : "No available dishes match these filters. Try a higher budget or fewer filters." };
};
