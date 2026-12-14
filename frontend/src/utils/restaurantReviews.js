const demoNames = ['Aarav', 'Diya', 'Kiran', 'Meera', 'Rohan', 'Ananya', 'Vikram', 'Isha'];
const demoComments = [
  'The flavours were nicely balanced. A comforting choice for lunch.',
  'Good portions and a satisfying meal. I would try another dish next time.',
  'The food was enjoyable, though I would have preferred a little more spice.',
  'A lovely mix of textures and flavours. Great for a relaxed meal.',
  'A tasty pick for sharing. The main dish was the highlight.',
  'Simple, satisfying food. The portion worked well for one person.',
  'Enjoyed the meal overall. A lighter side dish would make a nice addition.',
  'The seasoning stood out and the meal felt thoughtfully put together.',
];
function hash(value) {
  return Array.from(value).reduce((total, char) => (Math.imul(total, 31) + char.charCodeAt(0)) >>> 0, 17);
}
export function restaurantReviews(restaurant) {
  const existing = Array.isArray(restaurant.reviews) ? restaurant.reviews : [];
  const count = Number(restaurant.numOfReviews) > 0 ? Number(restaurant.numOfReviews) : existing.length;
  if (count > 0) {
    const average = existing.length ? existing.reduce((sum, item) => sum + Number(item.rating || 0), 0) / existing.length : 0;
    return { isDemo: false, count, rating: Number(restaurant.ratings) || average, reviews: existing };
  }
  const seed = hash(String(restaurant._id || restaurant.name));
  const reviews = Array.from({ length: 3 + seed % 4 }, (_, index) => ({
    name: demoNames[(seed + index * 3) % demoNames.length],
    rating: 3 + ((seed >>> (index % 8)) + index) % 3,
    Comment: demoComments[(seed + index * 5) % demoComments.length],
  }));
  return { isDemo: true, count: reviews.length, rating: reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length, reviews };
}
export function restaurantCuisine(restaurant) {
  const name = restaurant.name.toLowerCase();
  if (/pizza|pasta|italian/.test(name)) return 'Italian';
  if (/burger/.test(name)) return 'Burgers';
  if (/bowl|salad|healthy/.test(name)) return 'Healthy';
  if (/sweet|dessert|bakery|cake/.test(name)) return 'Sweets';
  if (/sushi|japanese/.test(name)) return 'Japanese';
  if (/kfc|american|fried chicken/.test(name)) return 'American';
  if (/biryani|thalappakatti|haldiram|spice|empire|imperial|meghana|dindigul|dum/.test(name)) return 'Indian';
  return 'Kitchen specials';
}
