const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
require("../node_modules/dotenv").config({ path: path.join(__dirname, "../config/config.env") });
process.env.MONGODB_DATABASE = "foodproject_integration_" + Date.now();
process.env.JWT_SECRET = "isolated-integration-test-secret";
process.env.JWT_EXPIRE = "1h";
process.env.NODE_ENV = "DEVELOPMENT";
process.env.AVATAR_STORAGE = "local";
const mongoose = require("mongoose");
const connect = require("../config/database");
const app = require("../app");
const User = require("../models/user");
const FoodItem = require("../models/foodItem");
const Order = require("../models/order");
const Menu = require("../models/menu");
const Cart = require("../models/cartModel");
const { seedCatalogue } = require("../services/catalogueService");
const stripe = require("../services/stripeClient");
const address = { address: "12 Test Road", city: "Bengaluru", phoneNo: "9876543210", postalCode: "560001", country: "IN" };

test("real database API integration", { timeout: 180000 }, async (t) => {
  let server;
  const files = [];
  t.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    for (const file of files) await fs.rm(file, { force: true });
    if (mongoose.connection.readyState === 1 && /^foodproject_integration_\d+$/.test(mongoose.connection.name)) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await connect();
  await Promise.all([User.init(), Cart.init(), Order.init()]);
  const seeded = await seedCatalogue();
  server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function api(route, { method = "GET", body, cookie } = {}) {
    const response = await fetch(base + "/api/v1" + route, {
      method, headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
  }
  async function signup(name, overrides = {}) {
    const result = await api("/users/signup", { method: "POST", body: {
      name, email: name.toLowerCase().replace(/ /g, "") + "@example.com", password: "Secure123!", passwordConfirm: "Secure123!", phoneNumber: "9876543210", ...overrides,
    } });
    assert.equal(result.status, 201, JSON.stringify(result.data));
    return { ...result, id: result.data.data.user._id };
  }
  const alice = await signup("Alice Test");
  const bob = await signup("Bob Test");
  const admin = await signup("Admin Test");
  await User.findByIdAndUpdate(admin.id, { role: "admin" });
  const restaurants = (await api("/eats/stores")).data.restaurants;
  const restaurant = restaurants.find((item) => item.name === "Green Bowl Kitchen");
  const food = await FoodItem.findOne({ restaurant: restaurant._id });
  async function add(user, item = food, quantity = 1) {
    return api("/eats/cart/add-to-cart", { method: "POST", cookie: user.cookie, body: { foodItemId: item.id, restaurantId: String(item.restaurant), quantity } });
  }
  const clear = (user) => api("/eats/cart/", { method: "DELETE", cookie: user.cookie });
  const place = (user, key = crypto.randomUUID(), deliveryInfo = address) => api("/eats/orders/new", { method: "POST", cookie: user.cookie, body: { paymentMethod: "cod", deliveryInfo, idempotencyKey: key, finalTotal: 1 } });

  await t.test("seed is complete and repeatable without duplicate records", async () => {
    assert.deepEqual(await seedCatalogue(), seeded);
    assert.equal(restaurants.length, 6);
    for (const restaurant of restaurants) {
      const menu = await api(`/eats/stores/${restaurant._id}/menus`);
      assert.equal(menu.status, 200);
      const categories = menu.data.data.flatMap((doc) => doc.menu);
      assert.equal(categories.length, 2);
      assert.equal(categories.flatMap((category) => category.items).length, 4);
      assert.ok(categories.flatMap((category) => category.items).every((item) => item.restaurant === restaurant._id));
    }
  });
  await t.test("search handles names, special characters and no results", async () => {
    assert.equal((await api("/eats/stores?keyword=Green")).data.count, 1);
    assert.equal((await api("/eats/stores?keyword=%5B")).data.count, 0);
    assert.equal((await api("/eats/stores?keyword=nonexistent")).data.count, 0);
    assert.equal((await api("/eats/stores/not-an-id/menus")).status, 400);
    assert.equal((await api("/eats/stores/000000000000000000000000/menus")).status, 404);
    assert.equal((await api("/missing-api")).status, 404);
  });
  await t.test("signup, cookie login, invalid credentials and duplicate email", async () => {
    assert.ok(alice.cookie?.startsWith("jwt="));
    assert.equal((await api("/users/me", { cookie: alice.cookie })).data.user.name, "Alice Test");
    const record = await User.findById(alice.id).select("+password");
    assert.notEqual(record.password, "Secure123!");
    assert.equal((await api("/users/login", { method: "POST", body: { email: "ALICETEST@EXAMPLE.COM", password: "Secure123!" } })).status, 200);
    assert.equal((await api("/users/login", { method: "POST", body: { email: "alicetest@example.com", password: "wrong" } })).status, 401);
    assert.equal((await api("/users/signup", { method: "POST", body: { name: "Duplicate", email: "alicetest@example.com", password: "Secure123!", passwordConfirm: "Secure123!", phoneNumber: "9876543210" } })).status, 409);
  });
  await t.test("avatar upload is stored and served without Cloudinary", async () => {
    const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=", "base64");
    const user = await signup("Avatar Test", { avatar: "data:image/png;base64," + image.toString("base64") });
    const url = user.data.data.user.avatar.url;
    files.push(path.join(__dirname, "..", url));
    const response = await fetch(base + url);
    assert.equal(response.status, 200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), image);
    assert.equal((await api("/users/me/update", { method: "PUT", cookie: user.cookie, body: { name: "Avatar Updated", email: "avatartest@example.com", avatar: "" } })).status, 200);
  });
  await t.test("all cart writes require authentication and ignore supplied user IDs", async () => {
    assert.equal((await api("/eats/cart/add-to-cart", { method: "POST", body: { userId: alice.id, foodItemId: food.id, restaurantId: restaurant._id, quantity: 1 } })).status, 401);
    const result = await api("/eats/cart/add-to-cart", { method: "POST", cookie: alice.cookie, body: { userId: bob.id, foodItemId: food.id, restaurantId: restaurant._id, quantity: 1 } });
    assert.equal(result.status, 200);
    assert.equal(result.data.cart.user, alice.id);
    assert.equal(result.data.cart.items[0].foodItem.stock, 50);
    assert.equal((await api("/eats/cart/get-cart", { cookie: bob.cookie })).data.data.items.length, 0);
  });
  await t.test("cart persists, updates, removes and validates stock and restaurant", async () => {
    assert.equal((await api("/eats/cart/get-cart", { cookie: alice.cookie })).data.data.items[0].quantity, 1);
    const update = (quantity) => api("/eats/cart/update-cart-item", { method: "POST", cookie: alice.cookie, body: { foodItemId: food.id, quantity } });
    assert.equal((await update(2)).data.cart.items[0].quantity, 2);
    for (const invalid of [0, -1, 1.5, 51]) assert.equal((await update(invalid)).status, 400);
    const other = await FoodItem.findOne({ restaurant: { $ne: restaurant._id } });
    assert.equal((await add(alice, other)).status, 409);
    assert.equal((await api("/eats/cart/add-to-cart", { method: "POST", cookie: alice.cookie, body: { foodItemId: other.id, restaurantId: restaurant._id, quantity: 1 } })).status, 400);
    assert.equal((await api("/eats/cart/delete-cart-item", { method: "DELETE", cookie: alice.cookie, body: { foodItemId: food.id } })).data.cart.items.length, 0);
  });
  let orderId;
  await t.test("COD checkout calculates prices on server and is idempotent", async () => {
    await add(alice, food, 2);
    const before = (await FoodItem.findById(food.id)).stock;
    const key = crypto.randomUUID();
    const result = await place(alice, key);
    assert.equal(result.status, 201, JSON.stringify(result.data));
    orderId = result.data.order._id;
    assert.equal(result.data.order.finalTotal, food.price * 2 + 55);
    assert.equal(result.data.order.paymentInfo.status, "pending");
    assert.equal(result.data.order.paymentMethod, "cod");
    assert.equal((await FoodItem.findById(food.id)).stock, before - 2);
    assert.equal((await api("/eats/cart/get-cart", { cookie: alice.cookie })).data.data.items.length, 0);
    assert.equal((await place(alice, key)).data.order._id, orderId);
    assert.equal((await FoodItem.findById(food.id)).stock, before - 2);
    assert.equal((await place(alice)).status, 400);
  });
  await t.test("order history and details enforce ownership", async () => {
    assert.equal((await api(`/eats/orders/${orderId}`, { cookie: alice.cookie })).status, 200);
    assert.equal((await api(`/eats/orders/${orderId}`, { cookie: bob.cookie })).status, 404);
    assert.equal((await api(`/eats/orders/${orderId}`)).status, 401);
    assert.equal((await api("/eats/orders/me/myOrders", { cookie: alice.cookie })).data.orders.length, 1);
    assert.equal((await api("/eats/orders/me/myOrders", { cookie: bob.cookie })).data.orders.length, 0);
  });
  await t.test("invalid delivery and stock failure preserve cart and inventory", async () => {
    await clear(alice); await add(alice);
    const before = (await FoodItem.findById(food.id)).stock;
    assert.equal((await place(alice, crypto.randomUUID(), { ...address, address: "" })).status, 400);
    assert.equal((await FoodItem.findById(food.id)).stock, before);
    await FoodItem.findByIdAndUpdate(food.id, { stock: 0 });
    assert.equal((await place(alice)).status, 409);
    assert.equal((await api("/eats/cart/get-cart", { cookie: alice.cookie })).data.data.items.length, 1);
    await FoodItem.findByIdAndUpdate(food.id, { stock: before });
    await clear(alice);
  });
  await t.test("concurrent checkout cannot oversell the last item", async () => {
    await clear(alice); await clear(bob);
    const before = (await FoodItem.findById(food.id)).stock;
    await FoodItem.findByIdAndUpdate(food.id, { stock: 1 });
    await add(alice); await add(bob);
    const results = await Promise.all([place(alice), place(bob)]);
    assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
    assert.equal((await FoodItem.findById(food.id)).stock, 0);
    await FoodItem.findByIdAndUpdate(food.id, { stock: before });
    await clear(alice); await clear(bob);
  });
  await t.test("admin CRUD and order status do not deduct stock again", async () => {
    assert.equal((await api("/eats/orders/admin/all", { cookie: alice.cookie })).status, 403);
    assert.equal((await api("/eats/orders/admin/all", { cookie: admin.cookie })).status, 200);
    const before = (await FoodItem.findById(food.id)).stock;
    for (const status of ["Preparing", "Out for delivery", "Delivered"]) {
      assert.equal((await api(`/eats/orders/${orderId}/status`, { method: "PATCH", cookie: admin.cookie, body: { status } })).status, 200);
    }
    assert.equal((await FoodItem.findById(food.id)).stock, before);
    assert.equal((await Order.findById(orderId)).paymentInfo.status, "paid");
    const created = await api(`/eats/stores/${restaurant._id}/menus`, { method: "POST", cookie: admin.cookie, body: { menu: [{ category: "Test Category" }] } });
    assert.equal(created.status, 201);
    const category = created.data.data.menu.find((item) => item.category === "Test Category");
    assert.equal((await api(`/eats/stores/${restaurant._id}/menus/${created.data.data._id}/categories/${category._id}`, { method: "DELETE", cookie: admin.cookie })).status, 204);
    assert.ok(!(await Menu.findById(created.data.data._id)).menu.id(category._id));
  });
  await t.test("Stripe uses a saved server-priced snapshot, verifies payment and prevents replay", async () => {
    await clear(alice); await add(alice);
    let creation;
    const payment = { id: "cs_test_integration", status: "open", payment_status: "unpaid", amount_total: (food.price + 55) * 100, currency: "inr", client_reference_id: alice.id, payment_intent: "pi_test_integration", shipping_details: { address: { line1: "12 Test Road", line2: "Apartment 2", city: "Bengaluru", postal_code: "560001", country: "IN" } }, customer_details: { phone: "9876543210" } };
    const webhooks = require("stripe")("sk_test_signatures").webhooks;
    const refunds = [];
    t.mock.method(stripe, "getClient", () => ({ webhooks, refunds: { create: async (data) => { refunds.push(data); return { id: "re_test" }; } }, checkout: { sessions: {
      create: async (data) => { creation = data; return { id: payment.id, url: "https://checkout.stripe.com/test" }; },
      retrieve: async () => payment,
    } } }));
    const created = await api("/payment/process", { method: "POST", cookie: alice.cookie, body: { items: [{ foodItem: { price: 1 } }] } });
    assert.equal(created.status, 200);
    assert.equal(creation.line_items[0].price_data.unit_amount, food.price * 100);
    const complete = (user) => api("/eats/orders/new", { method: "POST", cookie: user.cookie, body: { session_id: payment.id } });
    assert.equal((await complete(bob)).status, 404);
    assert.equal((await complete(alice)).status, 400);
    payment.status = "complete"; payment.payment_status = "paid";
    payment.amount_total += 100;
    assert.equal((await complete(alice)).status, 400);
    payment.amount_total -= 100;
    await api("/eats/cart/update-cart-item", { method: "POST", cookie: alice.cookie, body: { foodItemId: food.id, quantity: 2 } });
    const before = (await FoodItem.findById(food.id)).stock;
    const completed = await complete(alice);
    assert.equal(completed.status, 201, JSON.stringify(completed.data));
    assert.equal(completed.data.order.deliveryInfo.address, "12 Test Road, Apartment 2");
    assert.equal((await complete(alice)).data.order._id, completed.data.order._id);
    assert.equal((await FoodItem.findById(food.id)).stock, before - 1);
    assert.equal((await api("/eats/cart/get-cart", { cookie: alice.cookie })).data.data.items[0].quantity, 2);

    // Complete a second purchase via a signed webhook without a browser return.
    await clear(alice); await add(alice);
    payment.id = "cs_test_webhook"; payment.payment_intent = "pi_test_webhook";
    assert.equal((await api("/payment/process", { method: "POST", cookie: alice.cookie })).status, 200);
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_integration";
    async function webhook(valid = true) {
      const payload = JSON.stringify({ id: "evt_test", type: "checkout.session.completed", data: { object: payment } });
      const signature = webhooks.generateTestHeaderString({ payload, secret: valid ? process.env.STRIPE_WEBHOOK_SECRET : "wrong-secret" });
      return fetch(base + "/api/v1/payment/webhook", { method: "POST", headers: { "Content-Type": "application/json", "stripe-signature": signature }, body: payload });
    }
    assert.equal((await webhook(false)).status, 400);
    assert.equal((await webhook()).status, 200);
    assert.equal((await webhook()).status, 200);
    assert.equal(await Order.countDocuments({ checkoutSessionId: payment.id }), 1);

    // A paid session whose item sold out is refunded once and cannot be reused.
    await add(alice);
    payment.id = "cs_test_refund"; payment.payment_intent = "pi_test_refund";
    assert.equal((await api("/payment/process", { method: "POST", cookie: alice.cookie })).status, 200);
    const remaining = (await FoodItem.findById(food.id)).stock;
    await FoodItem.findByIdAndUpdate(food.id, { stock: 0 });
    assert.equal((await webhook()).status, 200);
    assert.equal(refunds.length, 1);
    await FoodItem.findByIdAndUpdate(food.id, { stock: remaining });
    assert.equal((await complete(alice)).status, 400);
    assert.equal(await Order.countDocuments({ checkoutSessionId: payment.id }), 0);
  });
  await t.test("coupon management is restricted and validation checks code, expiry and cart total", async () => {
    await clear(alice); await add(alice);
    const coupon = { couponName: "test10", subTitle: "Ten percent", minAmount: 100, maxDiscount: 50, discount: 10, details: "Integration coupon", expire: new Date(Date.now() + 86400000).toISOString() };
    assert.equal((await api("/coupon", { method: "POST", cookie: alice.cookie, body: coupon })).status, 403);
    const result = await api("/coupon", { method: "POST", cookie: admin.cookie, body: coupon });
    assert.equal(result.status, 201);
    const validate = (code) => api("/coupon/validate", { method: "POST", cookie: alice.cookie, body: { couponCode: code, cartItemsTotalAmount: 1 } });
    const valid = await validate("test10");
    assert.equal(valid.status, 200);
    assert.equal(valid.data.data.discount, Math.round(food.price * 0.1 * 100) / 100);
    assert.equal((await validate("missing")).status, 404);
    assert.equal((await api("/coupon/" + result.data.data._id, { method: "PATCH", cookie: admin.cookie, body: { expire: new Date(Date.now() - 86400000).toISOString() } })).status, 200);
    assert.equal((await validate("test10")).status, 404);
    assert.equal((await api("/coupon/" + result.data.data._id, { method: "DELETE", cookie: admin.cookie })).status, 204);
    await clear(alice);
  });
  await t.test("password reset invalidates old credentials and sessions", async () => {
    const emails = [];
    t.mock.method(require("../utils/email").prototype, "sendPasswordReset", async function () { emails.push(this.url); });
    assert.equal((await api("/users/forgetPassword", { method: "POST", body: { email: "bobtest@example.com" } })).status, 200);
    assert.equal(emails.length, 1);
    const token = new URL(emails[0]).pathname.split("/").pop();
    const result = await api("/users/resetPassword/" + token, { method: "PATCH", body: { password: "Updated123!", passwordConfirm: "Updated123!" } });
    assert.equal(result.status, 200);
    assert.equal((await api("/users/resetPassword/" + token, { method: "PATCH", body: { password: "Updated123!", passwordConfirm: "Updated123!" } })).status, 400);
    assert.equal((await api("/users/login", { method: "POST", body: { email: "bobtest@example.com", password: "Secure123!" } })).status, 401);
    assert.equal((await api("/users/login", { method: "POST", body: { email: "bobtest@example.com", password: "Updated123!" } })).status, 200);
    assert.equal((await api("/users/me", { cookie: bob.cookie })).status, 401);
  });
});
