const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
const { foodImage, restaurantImage } = require("../backend/services/catalogueImages");
const base = "http://127.0.0.1:5173";
async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const response = await page.request.get(base + "/api/v1/eats/stores");
    assert.equal(response.status(), 200);
    const { restaurants } = await response.json();
    const files = new Set();
    const foods = new Set();
    await fs.mkdir(path.resolve(__dirname, "../artifacts"), { recursive: true });
    await page.goto(base);
    await page.locator(".restaurant-image").first().waitFor();
    await page.waitForFunction((count) => document.querySelectorAll(".restaurant-image").length === count, restaurants.length);
    async function checkImages(selector) {
      const results = await page.locator(selector).evaluateAll(async (images) => Promise.all(images.map(async (image) => {
        image.loading = "eager";
        await image.decode();
        return { src: image.currentSrc, width: image.naturalWidth, alt: image.alt };
      })));
      for (const image of results) assert.ok(image.width > 0 && image.src.includes("/images/catalogue/"), "Image failed: " + JSON.stringify(image));
      return results.length;
    }
    assert.equal(await checkImages(".restaurant-image"), restaurants.length);
    await page.screenshot({ path: path.resolve(__dirname, "../artifacts/restaurants.png"), fullPage: true });
    for (const restaurant of restaurants) {
      assert.equal(restaurant.images[0].url, restaurantImage(restaurant.name).url, restaurant.name);
      files.add(restaurant.images[0].url);
      const response = await page.request.get(`${base}/api/v1/eats/stores/${restaurant._id}/menus`);
      const { data } = await response.json();
      const items = data.flatMap((doc) => doc.menu.flatMap((category) => category.items));
      for (const item of items) {
        assert.equal(item.images[0].url, foodImage(item.name).url, item.name);
        foods.add(item._id); files.add(item.images[0].url);
      }
      await page.goto(`${base}/eats/stores/${restaurant._id}/menus`);
      await page.locator(".food-image").first().waitFor();
      await page.waitForFunction((count) => document.querySelectorAll(".food-image").length === count, items.length);
      assert.equal(await checkImages(".food-image"), items.length);
      if (restaurant.name === "Green Bowl Kitchen") await page.screenshot({ path: path.resolve(__dirname, "../artifacts/menu.png"), fullPage: true });
      if (restaurant.name === "Burger Workshop") await page.screenshot({ path: path.resolve(__dirname, "../artifacts/menu-burgers.png"), fullPage: true });
    }
    for (const image of files) {
      const response = await page.request.get(base + image);
      assert.equal(response.status(), 200, image);
      assert.ok(response.headers()["content-type"].startsWith("image/"), image);
    }
    await page.goto(base + "/images/catalogue/credits.html");
    assert.equal(await page.locator("h1").innerText(), "Photo credits");
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ restaurants: restaurants.length, foodItems: foods.size, localPhotos: files.size, brokenImages: 0, browserErrors: 0, creditsPage: "passed" }, null, 2));
  } finally { await browser.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
