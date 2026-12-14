const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const crypto = require("node:crypto");
require("dotenv").config({ path: path.join(__dirname, "../config/config.env") });
process.env.MONGODB_DATABASE = "foodgenie_it_" + Date.now() + "_" + process.pid;
process.env.NODE_ENV = "DEVELOPMENT";
process.env.JWT_SECRET = "isolated-genie-integration-secret";
process.env.AI_RECOMMENDATIONS_ENABLED = "false";
const mongoose = require("mongoose");
const app = require("../app");
const connect = require("../config/database");
const User = require("../models/user");
const Food = require("../models/foodItem");
const Cart = require("../models/cartModel");
const Order = require("../models/order");
const Activity = require("../models/orderActivity");
const Recommendation = require("../models/recommendation");
const Coupon = require("../models/couponModel");
const { seedCatalogue } = require("../services/catalogueService");
const provider = require("../services/recommendationProvider");
const stripe = require("../services/stripeClient");
const deliveryInfo = { address: "15 Genie Road", city: "Bengaluru", phoneNo: "9876543210", postalCode: "560001", country: "IN" };
test("AI Food Genie business modules", { timeout: 180000 }, async (t) => {
  let server;
  t.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState === 1 && /^foodgenie_it_\d+_\d+$/.test(mongoose.connection.name)) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await connect();
  await Promise.all([User.init(), Cart.init(), Order.init(), Activity.init(), Recommendation.init(), Coupon.init()]);
  await seedCatalogue();
  server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  async function api(route, user, method = "GET", body) {
    const response = await fetch(base + route, { method, headers: { ...(user ? { Cookie: user.cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, data: response.status === 204 ? null : await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
  }
  async function signup(name) {
    const result = await api("/users/signup", null, "POST", { name, email: name.replace(/ /g, "").toLowerCase() + "@example.com", phoneNumber: "9876543210", password: "TestGenie123!", passwordConfirm: "TestGenie123!" });
    assert.equal(result.status, 201);
    return { id: result.data.data.user._id, cookie: result.cookie };
  }
  const alice = await signup("Genie Alice"), bob = await signup("Genie Bob"), admin = await signup("Genie Admin");
  await User.findByIdAndUpdate(admin.id, { role: "admin" });
  const paneer = await Food.findOne({ name: "Paneer Power Bowl" });
  const chickpea = await Food.findOne({ name: "Chickpea Garden Bowl" });
  const recommend = (body, user = alice) => api("/ai/recommendations", user, "POST", body);
  const clear = (user = alice) => api("/eats/cart/", user, "DELETE");
  const add = (food = paneer, user = alice) => api("/eats/cart/add-to-cart", user, "POST", { foodItemId: food.id, restaurantId: String(food.restaurant), quantity: 1 });

  await t.test("recommendations and all business dashboards enforce access", async () => {
    assert.equal((await recommend({}, null)).status, 401);
    for (const route of ["/admin/summary", "/admin/inventory", "/admin/users", "/admin/offers", "/admin/activity"]) {
      assert.equal((await api(route)).status, 401);
      assert.equal((await api(route, alice)).status, 403);
      assert.equal((await api(route, admin)).status, 200);
    }
  });
  await t.test("taste profiles persist, validate constraints and stay private", async () => {
    const preferences = { diet: "vegetarian", maxPrice: 200, spiceLevel: "mild", cuisines: ["Healthy"] };
    assert.equal((await api("/users/preferences", alice, "PUT", preferences)).status, 200);
    assert.deepEqual((await api("/users/preferences", alice)).data.preferences, preferences);
    assert.equal((await api("/users/preferences", bob)).data.preferences.diet, "any");
    assert.equal((await api("/users/preferences", alice, "PUT", { ...preferences, maxPrice: -1 })).status, 400);
    assert.equal((await api("/users/preferences", alice, "PUT", { ...preferences, diet: "invented" })).status, 400);
    assert.equal((await api("/users/preferences", alice, "PUT", { ...preferences, cuisines: ["unknown"] })).status, 400);
  });
  await t.test("provider outage gives honest fallback with strict diet, cuisine, stock and budget filtering", async () => {
    await Food.findByIdAndUpdate(chickpea.id, { stock: 0 });
    const result = await recommend({ query: "light lunch" });
    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.equal(result.data.engine, "rules");
    assert.match(result.data.message, /AI is unavailable/);
    assert.equal(result.data.items.length, 1);
    for (const entry of result.data.items) {
      assert.ok(entry.food.price <= 200 && entry.food.stock > 0);
      assert.equal(entry.food.dietaryType, "vegetarian");
      assert.equal(entry.food.cuisine, "Healthy");
      assert.equal(entry.food.spiceLevel, "mild");
      assert.notEqual(entry.id, paneer.id);
      assert.notEqual(entry.id, chickpea.id);
    }
    await Food.findByIdAndUpdate(chickpea.id, { stock: 50 });
  });
  await t.test("AI ranking rejects invented, over-budget and duplicate dishes", async (t) => {
    let prompt;
    t.mock.method(provider, "rank", async (data) => { prompt = data; return { recommendations: [
      { id: "000000000000000000000000", reason: "Invented meal" },
      { id: paneer.id, reason: "A paneer bowl from your selected cuisine.", price: 1 },
      { id: paneer.id, reason: "Duplicate" },
    ] }; });
    const result = await recommend({ query: "a paneer bowl", preferences: { diet: "vegetarian", maxPrice: 300, spiceLevel: "mild", cuisines: ["Healthy"] } });
    assert.equal(result.status, 200);
    assert.equal(result.data.engine, "groq");
    assert.equal(result.data.items.length, 1);
    assert.equal(result.data.items[0].food.price, paneer.price);
    assert.equal(result.data.items[0].food.restaurant._id, String(paneer.restaurant));
    assert.ok(!JSON.stringify(prompt).includes("@example.com"));
    assert.ok(!JSON.stringify(prompt).includes(deliveryInfo.address));
    const limited = await recommend({ query: "paneer", preferences: { maxPrice: 100 } });
    assert.ok(limited.data.items.every((entry) => entry.food.price <= 100));
    assert.notEqual(limited.data.engine, "groq");
  });
  await t.test("empty filters and invalid prompts never fabricate results", async () => {
    const empty = await recommend({ preferences: { maxPrice: 1 } });
    assert.equal(empty.status, 200);
    assert.equal(empty.data.items.length, 0);
    assert.match(empty.data.message, /No available dishes/);
    assert.equal((await recommend({ query: "a".repeat(301) })).status, 400);
    assert.equal((await recommend({ preferences: { maxPrice: "200" } })).status, 400);
  });
  let firstOrder;
  await t.test("self-service checkout records its automatic actions exactly once", async () => {
    await add();
    const body = { paymentMethod: "cod", deliveryInfo, idempotencyKey: crypto.randomUUID() };
    const order = await api("/eats/orders/new", alice, "POST", body);
    assert.equal(order.status, 201, JSON.stringify(order.data));
    firstOrder = order.data.order;
    const activities = await Activity.find({ order: firstOrder._id });
    assert.equal(activities.length, 1);
    assert.equal(activities[0].actor, "system");
    assert.deepEqual([...activities[0].actions], ["order_accepted", "inventory_deducted", "cod_recorded", "cart_cleared"]);
    assert.equal((await api("/eats/orders/new", alice, "POST", body)).data.order._id, firstOrder._id);
    assert.equal(await Activity.countDocuments({ order: firstOrder._id }), 1);
  });
  await t.test("order history personalizes candidate ranking without sending customer identity", async (t) => {
    let favourites;
    t.mock.method(provider, "rank", async (data) => { favourites = data.favourites; return { recommendations: [{ id: data.candidates[0].id, reason: "A match for your recent cuisine choices." }] }; });
    const result = await recommend({ preferences: { diet: "any", maxPrice: 500, spiceLevel: "any", cuisines: [] } });
    assert.equal(result.data.personalized, true);
    assert.ok(favourites.includes("Healthy"));
  });
  await t.test("dashboard reports actual money, pipeline and audited admin transitions", async () => {
    const before = (await api("/admin/summary", admin)).data;
    assert.equal(before.overview.orders, 1);
    assert.equal(before.overview.collectedRevenue, 0);
    assert.equal(before.overview.pendingCOD, firstOrder.finalTotal);
    assert.equal(before.overview.automaticOrders, 1);
    const transition = await api("/eats/orders/" + firstOrder._id + "/status", admin, "PATCH", { status: "Delivered" });
    assert.equal(transition.status, 200);
    assert.equal((await api("/eats/orders/" + firstOrder._id + "/status", admin, "PATCH", { status: "Delivered" })).status, 200);
    const after = (await api("/admin/summary", admin)).data;
    assert.equal(after.overview.collectedRevenue, firstOrder.finalTotal);
    assert.equal(after.overview.pendingCOD, 0);
    assert.equal(after.overview.manualUpdates, 1);
    assert.equal(after.daily.reduce((sum, day) => sum + day.orders, 0), 1);
    assert.match(after.measurementNote, /No manual-time reduction/);
    const events = (await api("/admin/activity?orderId=" + firstOrder._id, admin)).data.events;
    assert.equal(events.length, 2);
    assert.equal(events[0].actor, "admin");
  });
  await t.test("inventory edits are validated and update recommendation availability", async () => {
    const route = "/admin/inventory/" + paneer.id;
    assert.equal((await api(route, alice, "PATCH", { stock: 1 })).status, 403);
    assert.equal((await api(route, admin, "PATCH", { stock: -1 })).status, 400);
    assert.equal((await api(route, admin, "PATCH", { stock: 1.5 })).status, 400);
    assert.equal((await api(route, admin, "PATCH", { stock: 0, price: 219, dietaryType: "vegetarian", spiceLevel: "mild", cuisine: "Healthy" })).status, 200);
    const inventory = (await api("/admin/inventory?lowStock=true", admin)).data.items;
    assert.ok(inventory.some((item) => item._id === paneer.id));
    const picks = await recommend({ preferences: { diet: "any", maxPrice: 500, spiceLevel: "any", cuisines: [] } }, bob);
    assert.ok(!picks.data.items.some((entry) => entry.id === paneer.id));
    assert.ok((await api("/admin/summary", admin)).data.overview.lowStockItems >= 1);
    await api(route, admin, "PATCH", { stock: 50 });
  });
  let offer;
  await t.test("offers change actual COD totals and reject client-side price tampering", async () => {
    const created = await api("/coupon", admin, "POST", { couponName: "GENIE10", subTitle: "Genie offer", details: "Test offer", discount: 10, minAmount: 100, maxDiscount: 100, expire: new Date(Date.now() + 86400000).toISOString() });
    assert.equal(created.status, 201); offer = created.data.data;
    await clear(); await add();
    const preview = await api("/coupon/validate", alice, "POST", { couponCode: "genie10", cartItemsTotalAmount: 1 });
    assert.equal(preview.data.data.discount, 21.9);
    const order = await api("/eats/orders/new", alice, "POST", { paymentMethod: "cod", deliveryInfo, idempotencyKey: crypto.randomUUID(), couponCode: "GENIE10", discountPrice: 219, finalTotal: 1 });
    assert.equal(order.status, 201);
    assert.equal(order.data.order.discountPrice, 21.9);
    assert.equal(order.data.order.finalTotal, 252.1);
    assert.equal(order.data.order.couponCode, "GENIE10");
  });
  await t.test("Stripe uses the same server-calculated coupon total", async (t) => {
    await add();
    let creation;
    const payment = { id: "cs_genie_offer", url: "https://checkout.stripe.com/test", status: "complete", payment_status: "paid", amount_total: 25210, currency: "inr", client_reference_id: alice.id, payment_intent: "pi_genie_offer", shipping_details: { address: { line1: deliveryInfo.address, city: deliveryInfo.city, postal_code: deliveryInfo.postalCode, country: "IN" } }, customer_details: { phone: deliveryInfo.phoneNo } };
    t.mock.method(stripe, "getClient", () => ({ checkout: { sessions: { create: async (data) => { creation = data; return payment; }, retrieve: async () => payment } } }));
    const result = await api("/payment/process", alice, "POST", { couponCode: "GENIE10", finalTotal: 1 });
    assert.equal(result.status, 200);
    assert.equal(creation.line_items[0].price_data.unit_amount, 19710);
    assert.equal(creation.shipping_options[0].shipping_rate_data.fixed_amount.amount, 5500);
    const completed = await api("/eats/orders/new", alice, "POST", { session_id: payment.id });
    assert.equal(completed.status, 201, JSON.stringify(completed.data));
    assert.equal(completed.data.order.discountPrice, 21.9);
    assert.equal(completed.data.order.finalTotal, 252.1);
    assert.ok((await Activity.findOne({ order: completed.data.order._id })).actions.includes("payment_verified"));
  });
  await t.test("expired coupons do not create orders or deduct inventory", async () => {
    await api("/coupon/" + offer._id, admin, "PATCH", { expire: new Date(Date.now() - 1000).toISOString() });
    await add(); const stock = (await Food.findById(paneer.id)).stock;
    const result = await api("/eats/orders/new", alice, "POST", { paymentMethod: "cod", deliveryInfo, idempotencyKey: crypto.randomUUID(), couponCode: "GENIE10" });
    assert.equal(result.status, 404);
    assert.equal((await Food.findById(paneer.id)).stock, stock);
    await clear();
  });
  await t.test("customer access management excludes sensitive fields and prevents self-demotion", async () => {
    const users = (await api("/admin/users", admin)).data.users;
    assert.ok(users.some((user) => user._id === alice.id && user.orders >= 1));
    assert.ok(users.every((user) => !user.password && !user.passwordResetToken));
    assert.equal((await api("/admin/users/" + admin.id + "/role", admin, "PATCH", { role: "user" })).status, 400);
    assert.equal((await api("/admin/users/" + bob.id + "/role", alice, "PATCH", { role: "admin" })).status, 403);
    assert.equal((await api("/admin/users/" + bob.id + "/role", admin, "PATCH", { role: "admin" })).status, 200);
    assert.equal((await api("/admin/users/" + bob.id + "/role", admin, "PATCH", { role: "user" })).status, 200);
  });
  await t.test("restaurant editing is admin-only, preserves feedback and stock, and rejects unsafe input", async () => {
    const Restaurant = require("../models/restaurant");
    const before = await Restaurant.findById(paneer.restaurant).lean();
    const route = "/eats/stores/" + before._id;
    assert.equal((await api(route, null, "PATCH", { name: "Changed" })).status, 401);
    assert.equal((await api(route, alice, "PATCH", { name: "Changed" })).status, 403);
    for (const body of [{ name: "  " }, { address: 2 }, { isVeg: "true" }, { location: { type: "Point", coordinates: [200, 91] } }, { images: [{ url: "javascript:alert(1)" }] }, { ratings: 5, reviews: [] }]) {
      assert.equal((await api(route, admin, "PATCH", body)).status, 400, JSON.stringify(body));
    }
    const stock = (await Food.findById(paneer.id)).stock;
    const changed = await api(route, admin, "PATCH", { name: "Edited Kitchen", address: "42 Admin Road, Bengaluru", isVeg: false, location: { type: "Point", coordinates: [77.6, 12.9] }, images: [{ url: "/images/catalogue/chickpea-bowl.jpg", public_id: "test-cover" }], ratings: 5, numOfReviews: 999, reviews: [] });
    assert.equal(changed.status, 200);
    assert.equal(changed.data.data.name, "Edited Kitchen");
    assert.equal(changed.data.data.ratings, before.ratings);
    assert.equal(changed.data.data.numOfReviews, before.numOfReviews);
    assert.deepEqual(changed.data.data.reviews, JSON.parse(JSON.stringify(before.reviews)));
    assert.equal((await Food.findById(paneer.id)).stock, stock);
    assert.equal((await api(route)).data.data.address, "42 Admin Road, Bengaluru");
    assert.equal((await api("/eats/stores/" + new mongoose.Types.ObjectId(), admin, "PATCH", { name: "Missing" })).status, 404);
    await api(route, admin, "PATCH", { name: before.name, address: before.address, isVeg: before.isVeg, location: before.location, images: before.images });
  });
  await t.test("customer reviews calculate averages atomically and preserve legacy reviews", async () => {
    const Restaurant = require("../models/restaurant");
    const store = await Restaurant.findById(paneer.restaurant);
    store.reviews = [{ name: "Legacy", rating: 3, Comment: "Existing review" }];
    store.ratings = 3; store.numOfReviews = 1; await store.save();
    const route = "/ai/stores/" + store.id + "/review";
    assert.equal((await api(route, null, "PUT", { rating: 5, Comment: "Good" })).status, 401);
    for (const payload of [{ rating: 0, Comment: "Bad" }, { rating: 5.5, Comment: "Bad" }, { rating: 5, Comment: "  " }, { rating: 5, Comment: "x".repeat(1001) }]) assert.equal((await api(route, alice, "PUT", payload)).status, 400);
    const results = await Promise.all([api(route, alice, "PUT", { rating: 5, Comment: "Great", name: "Spoof" }), api(route, bob, "PUT", { rating: 4, Comment: "Nice" })]);
    assert.ok(results.every((result) => result.status === 200), JSON.stringify(results));
    let saved = await Restaurant.findById(store.id);
    assert.equal(saved.numOfReviews, 3); assert.equal(saved.ratings, 4);
    assert.equal(saved.reviews.find((review) => String(review.user) === alice.id).name, "Genie Alice");
    assert.equal((await api(route, alice, "PUT", { rating: 2, Comment: "Updated" })).status, 200);
    saved = await Restaurant.findById(store.id);
    assert.equal(saved.numOfReviews, 3); assert.equal(saved.ratings, 3);
    assert.equal(saved.reviews.find((review) => String(review.user) === alice.id).Comment, "Updated");
    assert.equal((await api("/eats/stores/" + store.id)).data.data.ratings, 3);
  });
  await t.test("recommendation rate limiting prevents unbounded provider calls", async () => {
    const user = await signup("Rate Limit User");
    for (let index = 0; index < 12; index++) assert.equal((await recommend({ preferences: { maxPrice: 1 } }, user)).status, 200);
    assert.equal((await recommend({ preferences: { maxPrice: 1 } }, user)).status, 429);
  });
  await t.test("manual delivery updates cannot mark an unverified online payment as paid", async () => {
    const before = (await api("/admin/summary", admin)).data.overview.collectedRevenue;
    const legacy = await Order.create({
      user: bob.id, restaurant: paneer.restaurant, deliveryInfo, orderItems: [{ name: paneer.name, quantity: 1, price: paneer.price, image: paneer.images[0].url, fooditem: paneer.id }],
      itemsPrice: paneer.price, finalTotal: paneer.price + 55, deliveryCharge: 55, paymentMethod: "stripe", paymentInfo: { status: "unpaid" },
    });
    const result = await api("/eats/orders/" + legacy.id + "/status", admin, "PATCH", { status: "Delivered" });
    assert.equal(result.status, 200);
    assert.equal(result.data.order.paymentInfo.status, "unpaid");
    assert.equal((await api("/admin/summary", admin)).data.overview.collectedRevenue, before);
  });
});
