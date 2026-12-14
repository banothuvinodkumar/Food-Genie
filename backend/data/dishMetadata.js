const groups = [
  ["vegetarian", "mild", "Healthy", ["Paneer Power Bowl", "Chickpea Garden Bowl", "Sweet Potato Wedges"]],
  ["non-vegetarian", "medium", "Indian", ["Chicken Dum Biryani", "fish"]],
  ["vegetarian", "medium", "Indian", ["Vegetable Dum Biryani", "Paneer Tikka"]],
  ["non-vegetarian", "hot", "Indian", ["Chicken Pepper Fry"]],
  ["vegetarian", "mild", "Italian", ["Classic Margherita", "Garden Veggie Pizza", "Cheesy Garlic Bread"]],
  ["vegetarian", "hot", "Italian", ["Pasta Arrabbiata"]],
  ["non-vegetarian", "medium", "Indian", ["Butter Chicken"]],
  ["vegetarian", "mild", "Indian", ["Palak Paneer", "Butter Naan", "Jeera Rice", "idli"]],
  ["non-vegetarian", "medium", "American", ["Crispy Chicken Burger"]],
  ["vegetarian", "mild", "American", ["Garden Veg Burger", "Classic Fries"]],
  ["vegetarian", "mild", "Desserts", ["Chocolate Brownie", "Gulab Jamun", "ice cream"]],
  ["vegetarian", "mild", "Beverages", ["Fresh Lime Soda", "Chocolate Milkshake", "Mango Lassi", "Cold Coffee", "thumbs up", "thums up"]],
  ["vegetarian", "medium", "Chinese", ["noodles", "nooddles"]],
];
const catalogue = Object.fromEntries(groups.flatMap(([dietaryType, spiceLevel, cuisine, names]) => names.map((name) => [name.toLowerCase(), { dietaryType, spiceLevel, cuisine }])));
exports.forDish = (name = "") => catalogue[name.trim().toLowerCase()] || {};
exports.resolve = (food) => {
  const known = exports.forDish(food.name);
  return {
    dietaryType: food.dietaryType && food.dietaryType !== "unknown" ? food.dietaryType : known.dietaryType || "unknown",
    spiceLevel: food.spiceLevel && food.spiceLevel !== "unknown" ? food.spiceLevel : known.spiceLevel || "unknown",
    cuisine: food.cuisine || known.cuisine || "Other",
  };
};
exports.cuisines = ["Indian", "Italian", "American", "Healthy", "Japanese", "Chinese", "Desserts", "Beverages", "Other"];
