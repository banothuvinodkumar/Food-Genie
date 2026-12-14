const Restaurant = require("../models/restaurant");
const FoodItem = require("../models/foodItem");
const Menu = require("../models/menu");
const catalogue = require("../data/catalogue");
const { foodImage, restaurantImage } = require("./catalogueImages");
const image = (name, restaurant = false) => [(restaurant ? restaurantImage(name) : foodImage(name)) || { public_id: "sample", url: "/images/menu-food.png" }];

// Add missing sample records and links; preserve existing prices, stock and reviews.
async function seedCatalogue() {
  for (const entry of catalogue) {
    let restaurant = await Restaurant.findOne({ name: entry.name });
    if (!restaurant) restaurant = await Restaurant.create({
      name: entry.name, address: entry.address, isVeg: entry.isVeg, sampleMenu: true,
      location: { type: "Point", coordinates: [77.5946, 12.9716] }, images: image(entry.name, true),
    });
    let menu = await Menu.findOne({ restaurant: restaurant.id });
    if (!menu) menu = new Menu({ restaurant: restaurant.id, menu: [] });
    for (const [category, dishes] of Object.entries(entry.categories)) {
      let group = menu.menu.find((item) => item.category === category);
      if (!group) { menu.menu.push({ category, items: [] }); group = menu.menu[menu.menu.length - 1]; }
      for (const [name, price, description] of dishes) {
        let food = await FoodItem.findOne({ restaurant: restaurant.id, name });
        if (!food) food = await FoodItem.create({ name, price, description, category, ...require("../data/dishMetadata").forDish(name), restaurant: restaurant.id, stock: 50, images: image(name) });
        if (!group.items.some((id) => String(id) === food.id)) group.items.push(food.id);
      }
    }
    await menu.save();
  }
  // Existing restaurants also need valid, reachable menu entries.
  for (const restaurant of await Restaurant.find()) {
    let foods = await FoodItem.find({ restaurant: restaurant.id });
    if (!foods.length) {
      const dishes = restaurant.isVeg ? catalogue[0].categories : catalogue[1].categories;
      for (const [category, items] of Object.entries(dishes)) {
        for (const [name, price, description] of items) foods.push(await FoodItem.create({
          name, price, description, category, ...require("../data/dishMetadata").forDish(name), restaurant: restaurant.id, stock: 50, images: image(name),
        }));
      }
      await Restaurant.updateOne({ _id: restaurant.id }, { $set: { sampleMenu: true } });
    }
    const documents = await Menu.find({ restaurant: restaurant.id });
    const linked = new Set(documents.flatMap((doc) => doc.menu.flatMap((category) => category.items.map(String))));
    const missing = foods.filter((food) => !linked.has(food.id));
    if (missing.length) {
      const menu = documents[0] || new Menu({ restaurant: restaurant.id, menu: [] });
      for (const food of missing) {
        const category = food.category || "Menu";
        let group = menu.menu.find((item) => item.category === category);
        if (!group) { menu.menu.push({ category, items: [] }); group = menu.menu[menu.menu.length - 1]; }
        group.items.push(food.id);
      }
      await menu.save();
    }
  }
  return { restaurants: await Restaurant.countDocuments(), menus: await Menu.countDocuments(), foodItems: await FoodItem.countDocuments() };
}
module.exports = { seedCatalogue };
