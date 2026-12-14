const Cart = require("../models/cartModel");
const FoodItem = require("../models/foodItem");
const Restaurant = require("../models/restaurant");
const catchAsync = require("../middlewares/catchAsyncErrors");
const ErrorHandler = require("../utils/errorHandler");
const emptyCart = () => ({ items: [], restaurant: null });
async function populatedCart(userId) {
  const cart = await Cart.findOne({ user: userId })
    .populate("items.foodItem", "name price stock images restaurant")
    .populate("restaurant", "name");
  if (!cart) return emptyCart();
  cart.items = cart.items.filter((item) => item.foodItem);
  return cart;
}
function quantity(value) {
  if (!Number.isInteger(value) || value < 1 || value > 100) throw new ErrorHandler("Quantity must be a whole number between 1 and 100", 400);
  return value;
}
exports.getCartItem = catchAsync(async (req, res) => {
  res.json({ success: true, data: await populatedCart(req.user.id) });
});
exports.addItemToCart = catchAsync(async (req, res) => {
  const { foodItemId, restaurantId } = req.body;
  const count = quantity(req.body.quantity ?? 1);
  const food = await FoodItem.findById(foodItemId);
  if (!food || !await Restaurant.exists({ _id: restaurantId, isActive: { $ne: false } })) throw new ErrorHandler("Food item or restaurant not found", 404);
  if (String(food.restaurant) !== restaurantId) throw new ErrorHandler("Food item does not belong to this restaurant", 400);
  let cart = await Cart.findOne({ user: req.user.id });
  if (cart?.items.length && String(cart.restaurant) !== restaurantId) {
    if (!req.body.replaceCart) throw new ErrorHandler("Your cart contains food from another restaurant. Clear it before switching restaurants.", 409);
    cart.items = [];
  }
  if (!cart) cart = new Cart({ user: req.user.id, restaurant: restaurantId, items: [] });
  cart.restaurant = restaurantId;
  const item = cart.items.find((entry) => String(entry.foodItem) === foodItemId);
  const nextQuantity = quantity((item?.quantity || 0) + count);
  if (nextQuantity > food.stock) throw new ErrorHandler("Not enough stock for this item", 400);
  if (item) item.quantity = nextQuantity;
  else cart.items.push({ foodItem: foodItemId, quantity: count });
  await cart.save();
  res.json({ success: true, cart: await populatedCart(req.user.id) });
});
exports.updateCartItemQuantity = catchAsync(async (req, res) => {
  const count = quantity(req.body.quantity);
  const cart = await Cart.findOne({ user: req.user.id });
  const item = cart?.items.find((entry) => String(entry.foodItem) === req.body.foodItemId);
  if (!item) throw new ErrorHandler("Cart item not found", 404);
  const food = await FoodItem.findById(item.foodItem);
  if (!food || count > food.stock) throw new ErrorHandler("Not enough stock for this item", 400);
  item.quantity = count;
  await cart.save();
  res.json({ success: true, cart: await populatedCart(req.user.id) });
});
exports.deleteCartItem = catchAsync(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id });
  if (cart) {
    cart.items = cart.items.filter((item) => String(item.foodItem) !== req.body.foodItemId);
    if (!cart.items.length) await cart.deleteOne();
    else await cart.save();
  }
  res.json({ success: true, cart: await populatedCart(req.user.id) });
});
exports.clearCart = catchAsync(async (req, res) => {
  await Cart.deleteOne({ user: req.user.id });
  res.json({ success: true, cart: emptyCart() });
});
