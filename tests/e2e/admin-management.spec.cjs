const { test, expect } = require("@playwright/test");
test.setTimeout(90000);
async function login(page) {
  await page.goto("/users/login");
  await page.getByLabel("Email", { exact: true }).fill("admin@example.com");
  await page.getByLabel("Password", { exact: true }).fill("TestAdmin123!");
  await page.getByRole("button", { name: "LOGIN", exact: true }).click();
  await expect(page.getByRole("link", { name: "Admin dashboard", exact: true })).toBeVisible();
}
test("admin edits restaurant details and manages scoped stock with public availability", async ({ page }) => {
  const { restaurants } = await (await page.request.get("/api/v1/eats/stores")).json();
  const original = restaurants.find((restaurant) => restaurant.name === "Green Bowl Kitchen");
  const originalMenu = await (await page.request.get(`/api/v1/eats/stores/${original._id}/menus`)).json();
  const originalFood = originalMenu.data.flatMap((document) => document.menu.flatMap((category) => category.items)).find((item) => item.name === "Paneer Power Bowl");
  await login(page);
  try {
  await page.getByRole("link", { name: "Admin dashboard", exact: true }).click();
  await page.getByRole("navigation", { name: "Administration" }).getByRole("link", { name: "Restaurants", exact: true }).click();
  await page.getByLabel("Search managed restaurants").fill(original.name);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.screenshot({ path: "artifacts/admin-restaurants.png", fullPage: true });
  await page.getByRole("link", { name: "Edit restaurant", exact: true }).click();
  await page.getByLabel("Restaurant name", { exact: true }).fill("Green Bowl Test Kitchen");
  await page.getByLabel("Restaurant address", { exact: true }).fill("42 Garden Road, Bengaluru");
  await page.getByLabel("Cover image URL or local path").fill("/images/catalogue/chickpea-bowl.jpg");
  await page.getByLabel("Pure vegetarian restaurant").uncheck();
  await page.getByRole("button", { name: "Save restaurant" }).click();
  await expect(page.getByText("Restaurant updated.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Restaurant name", { exact: true })).toHaveValue("Green Bowl Test Kitchen");
  await expect(page.getByLabel("Pure vegetarian restaurant")).not.toBeChecked();
  const saved = (await (await page.request.get("/api/v1/eats/stores/" + original._id)).json()).data;
  expect(saved.address).toBe("42 Garden Road, Bengaluru");
  await page.screenshot({ path: "artifacts/admin-restaurant-edit.png", fullPage: true });
  await page.getByRole("link", { name: "Manage stock", exact: true }).click();
  await expect(page.getByLabel("Filter stock by restaurant")).toHaveValue(original._id);
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page.getByLabel("Search inventory").fill("Paneer Power Bowl");
  const stock = page.getByLabel("Stock for Paneer Power Bowl", { exact: true });
  await expect(stock).toBeVisible();
  const before = await stock.inputValue();
  await stock.fill("0");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Inventory updated.", { exact: true })).toBeVisible();
  await expect(page.getByText("Out of stock", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByLabel("Search inventory").fill("Paneer Power Bowl");
  await expect(stock).toHaveValue("0");
  await page.screenshot({ path: "artifacts/admin-stock-management.png", fullPage: true });
  const customer = await page.context().browser().newPage();
  try {
    await customer.goto(new URL(`/eats/stores/${original._id}/menus`, page.url()).href);
    const food = customer.locator(".card").filter({ has: customer.getByRole("heading", { name: "Paneer Power Bowl", exact: true }) });
    await expect(food.getByRole("button", { name: "Add to Cart" })).toBeDisabled();
  } finally { await customer.close(); }
  await page.goto(`/admin/inventory?restaurant=${original._id}`);
  await page.getByLabel("Search inventory").fill("Paneer Power Bowl");
  await stock.fill(before);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Inventory updated.", { exact: true })).toBeVisible();
  expect((await page.request.patch("/api/v1/eats/stores/" + original._id, { data: { name: original.name, address: original.address, isVeg: original.isVeg, images: original.images } })).ok()).toBeTruthy();
  } finally {
    await page.request.patch("/api/v1/eats/stores/" + original._id, { data: { name: original.name, address: original.address, isVeg: original.isVeg, images: original.images } });
    await page.request.patch("/api/v1/admin/inventory/" + originalFood._id, { data: { stock: originalFood.stock } });
  }
});

test("admin filters and fulfils an order without deducting stock again", async ({ page, request }) => {
  const { restaurants } = await (await request.get("/api/v1/eats/stores")).json();
  const restaurant = restaurants.find((item) => item.name === "Green Bowl Kitchen");
  const menu = await (await request.get(`/api/v1/eats/stores/${restaurant._id}/menus`)).json();
  const food = menu.data.flatMap((document) => document.menu.flatMap((category) => category.items)).find((item) => item.name === "Paneer Power Bowl");
  const email = `fulfilment${Date.now()}@example.test`;
  expect((await request.post("/api/v1/users/signup", { data: { name: "Fulfilment Customer", email, phoneNumber: "9876543210", password: "TestBuyer123!", passwordConfirm: "TestBuyer123!" } })).status()).toBe(201);
  expect((await request.post("/api/v1/eats/cart/add-to-cart", { data: { restaurantId: restaurant._id, foodItemId: food._id, quantity: 1 } })).ok()).toBeTruthy();
  const result = await request.post("/api/v1/eats/orders/new", { data: { paymentMethod: "cod", idempotencyKey: `admin_fulfil_${Date.now()}`, deliveryInfo: { address: "12 Admin Street", city: "Bengaluru", phoneNo: "9876543210", postalCode: "560001", country: "IN" } } });
  expect(result.status()).toBe(201);
  const { order } = await result.json();
  await login(page);
  await page.goto(`/admin/orders?restaurant=${restaurant._id}`);
  await expect(page.getByLabel("Filter orders by restaurant")).toHaveValue(restaurant._id);
  await page.getByLabel("Search orders").fill(order._id);
  await expect(page.locator(".order-summary")).toHaveCount(1);
  await expect(page.getByText("1 × Paneer Power Bowl", { exact: true })).toBeVisible();
  await page.getByLabel("Filter orders by status").selectOption("Delivered");
  await expect(page.getByText("No orders match these filters.")).toBeVisible();
  await page.getByLabel("Filter orders by status").selectOption("");
  const status = page.getByLabel("Order status", { exact: true });
  for (const value of ["Preparing", "Out for delivery", "Delivered"]) {
    const response = page.waitForResponse((response) => response.url().endsWith(`/orders/${order._id}/status`) && response.request().method() === "PATCH");
    await status.selectOption(value);
    expect((await response).ok()).toBeTruthy();
    await expect(status).toHaveValue(value);
  }
  await expect(status).toBeDisabled();
  await page.reload();
  await page.getByLabel("Search orders").fill(order._id);
  await expect(status).toHaveValue("Delivered");
  await page.screenshot({ path: "artifacts/admin-order-management.png", fullPage: true });
  const completed = (await (await page.request.get(`/api/v1/eats/orders/${order._id}`)).json()).order;
  expect(completed.paymentInfo.status).toBe("paid");
  const updatedMenu = await (await page.request.get(`/api/v1/eats/stores/${restaurant._id}/menus`)).json();
  const updatedFood = updatedMenu.data.flatMap((document) => document.menu.flatMap((category) => category.items)).find((item) => item._id === food._id);
  expect(updatedFood.stock).toBe(food.stock - 1);
});
