const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("http://127.0.0.1:5173/");
    await page.locator(".restaurant-card").first().waitFor();
    const response = await page.request.get("http://127.0.0.1:5173/api/v1/eats/stores");
    const { restaurants } = await response.json();
    assert.ok(restaurants.length >= 6);
    await page.waitForFunction((count) => document.querySelectorAll(".restaurant-card").length === count, restaurants.length);
    for (const restaurant of restaurants) {
      const response = await page.request.get(`http://127.0.0.1:5173/api/v1/eats/stores/${restaurant._id}/menus`);
      assert.equal(response.status(), 200);
      const menu = await response.json();
      assert.ok(menu.data.flatMap((doc) => doc.menu.flatMap((category) => category.items)).length > 0, restaurant.name + " has no menu");
    }
    const directory = path.resolve(__dirname, "../artifacts");
    await fs.mkdir(directory, { recursive: true });
    await page.screenshot({ path: path.join(directory, "restaurants.png"), fullPage: true });
    await page.getByRole("textbox", { name: "Search restaurants" }).fill("Green Bowl");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll(".restaurant-card").length === 1);
    await page.locator("h4").getByRole("link", { name: "Green Bowl Kitchen" }).click();
    await page.locator(".card-title").first().waitFor();
    assert.equal(await page.locator(".card-title").count(), 4);
    await page.screenshot({ path: path.join(directory, "menu.png"), fullPage: true });
    assert.deepEqual(errors, []);
    console.log(`PASS: running site displays ${restaurants.length} restaurants; every restaurant has menu items; search and menu navigation work with no browser exceptions.`);
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
