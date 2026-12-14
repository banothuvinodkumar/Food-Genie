const photos = require("../../frontend/public/images/catalogue/sources.json");
const dishes = {
  "paneer power bowl": "paneer-bowl", "chickpea garden bowl": "chickpea-bowl",
  "sweet potato wedges": "sweet-potato-wedges", "fresh lime soda": "lime-soda",
  "chicken dum biryani": "chicken-biryani", "vegetable dum biryani": "vegetable-biryani",
  "chicken pepper fry": "chicken-pepper-fry", "paneer tikka": "paneer-tikka",
  "classic margherita": "margherita-pizza", "garden veggie pizza": "vegetable-pizza",
  "cheesy garlic bread": "garlic-bread", "pasta arrabbiata": "arrabbiata-pasta",
  "butter chicken": "butter-chicken", "palak paneer": "palak-paneer",
  "butter naan": "butter-naan", "jeera rice": "jeera-rice",
  "crispy chicken burger": "chicken-burger", "garden veg burger": "vegetable-burger",
  "classic fries": "fries", "chocolate milkshake": "chocolate-milkshake",
  "chocolate brownie": "chocolate-brownie", "gulab jamun": "gulab-jamun",
  "mango lassi": "mango-lassi", "cold coffee": "cold-coffee",
  "fish": "fish-fry", "thumbs up": "cola", "thums up": "cola", "ice cream": "ice-cream", "idli": "idli", "nooddles": "noodles", "noodles": "noodles",
};
const restaurants = {
  "green bowl kitchen": "chickpea-bowl", "biryani house": "chicken-biryani", "pizza corner": "margherita-pizza",
  "spice route": "indian-spread", "burger workshop": "chicken-burger", "sweet treats": "chocolate-brownie",
  "dindigul thalappakatti": "chicken-biryani", "mani's dum biryani": "vegetable-biryani",
  "haldiram'ss": "indian-spread", "haldiram's": "indian-spread", "kfc": "fried-chicken",
  "empire restaurant": "butter-chicken", "imperial restaurant since 1954": "paneer-tikka",
  "meghana's biryani": "chicken-biryani", "daily sushi": "sushi", "new": "noodles",
};
const normalize = (name = "") => name.trim().toLowerCase();
function image(key) {
  return photos[key] ? { public_id: "catalogue:" + key, url: photos[key].path } : null;
}
exports.foodImage = (name) => image(dishes[normalize(name)]);
exports.restaurantImage = (name) => image(restaurants[normalize(name)]);
exports.dishes = dishes;
exports.restaurants = restaurants;
