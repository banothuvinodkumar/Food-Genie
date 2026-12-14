const Menu = require("../models/menu");
const Restaurant = require("../models/restaurant");
const FoodItem = require("../models/foodItem");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");
async function restaurantId(req) {
  const id = req.params.storeId || req.body.restaurant;
  if (!id || !await Restaurant.exists({ _id: id, isActive: { $ne: false } })) throw new ErrorHandler("Restaurant not found", 404);
  return id;
}
exports.getAllMenus = catchAsync(async (req, res) => {
  const id = req.params.storeId ? await restaurantId(req) : null;
  const data = await Menu.find(id ? { restaurant: id } : {}).populate("menu.items");
  for (const doc of data) for (const category of doc.menu) category.items = category.items.filter((food) => food && String(food.restaurant) === String(doc.restaurant));
  const restaurant = id ? await Restaurant.findById(id) : null;
  res.json({ success: true, count: data.length, data, restaurant });
});
exports.createMenu = catchAsync(async (req, res) => {
  const id = await restaurantId(req);
  const categories = req.body.menu;
  if (!Array.isArray(categories) || !categories.length || categories.some((entry) => !entry.category?.trim())) throw new ErrorHandler("Menu category is required", 400);
  let menu = await Menu.findOne({ restaurant: id });
  if (!menu) menu = new Menu({ restaurant: id, menu: [] });
  for (const entry of categories) {
    if (menu.menu.some((item) => item.category.toLowerCase() === entry.category.trim().toLowerCase())) throw new ErrorHandler("This category already exists", 409);
    menu.menu.push({ category: entry.category.trim(), items: [] });
  }
  await menu.save();
  res.status(201).json({ success: true, data: menu });
});
exports.deleteMenu = catchAsync(async (req, res) => {
  const menu = await Menu.findOneAndDelete({ _id: req.params.menuId, ...(req.params.storeId ? { restaurant: req.params.storeId } : {}) });
  if (!menu) throw new ErrorHandler("Menu not found", 404);
  res.status(204).end();
});
exports.deleteMenuCategory = catchAsync(async (req, res) => {
  const menu = await Menu.findOne({ _id: req.params.menuId, restaurant: req.params.storeId });
  const category = menu?.menu.id(req.params.categoryId);
  if (!category) throw new ErrorHandler("Menu category not found", 404);
  category.deleteOne();
  await menu.save();
  res.status(204).end();
});
exports.addItemToMenu = catchAsync(async (req, res) => {
  const { category, foodItemId } = req.body;
  if (!category?.trim()) throw new ErrorHandler("Category is required", 400);
  const menu = await Menu.findOne({ _id: req.params.menuId, ...(req.params.storeId ? { restaurant: req.params.storeId } : {}) });
  if (!menu) throw new ErrorHandler("Menu not found", 404);
  const food = await FoodItem.findOne({ _id: foodItemId, restaurant: menu.restaurant });
  if (!food) throw new ErrorHandler("Food item does not belong to this restaurant", 400);
  let group = menu.menu.find((entry) => entry.category === category);
  if (!group) { menu.menu.push({ category, items: [] }); group = menu.menu[menu.menu.length - 1]; }
  if (!group.items.some((id) => String(id) === foodItemId)) group.items.push(foodItemId);
  await menu.save();
  await menu.populate("menu.items");
  res.json({ success: true, data: menu });
});
