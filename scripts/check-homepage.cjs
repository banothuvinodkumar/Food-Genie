const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const directory = path.resolve(__dirname, "../artifacts");
    await fs.mkdir(directory, { recursive: true });
    await page.goto("http://127.0.0.1:5173/");
    const response = await page.request.get("http://127.0.0.1:5173/api/v1/eats/stores");
    assert.equal(response.status(), 200);
    const { restaurants } = await response.json();
    const cards = page.locator(".restaurant-card");
    await page.waitForFunction((count) => document.querySelectorAll(".restaurant-card").length === count, restaurants.length);
    async function layout() {
      await page.locator(".restaurant-image").evaluateAll((images) => Promise.all(images.map((image) => { image.loading = "eager"; return image.decode(); })));
      const bounds = await cards.evaluateAll((items) => items.map((item) => {
        const box = item.getBoundingClientRect();
        const image = item.querySelector(".restaurant-image").getBoundingClientRect();
        return { height: box.height, width: box.width, imageHeight: image.height };
      }));
      assert.ok(bounds.length > 0);
      for (const field of ["height", "width", "imageHeight"]) {
        const sizes = bounds.map((box) => box[field]);
        assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 2, `Restaurant ${field} must be consistent: ${sizes.join(", ")}`);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "No horizontal page overflow");
      return bounds[0];
    }
    const desktop = await layout();
    const namesBefore = await cards.locator("h4").allTextContents();
    const ratingsBefore = await cards.evaluateAll((items) => items.map((item) => item.getAttribute("data-rating")));
    for (const restaurant of restaurants.filter((item) => item.numOfReviews > 0)) {
      const card = cards.filter({ has: page.locator("h4").getByRole("link", { name: restaurant.name, exact: true }) });
      assert.ok(Math.abs(Number(await card.getAttribute("data-rating")) - restaurant.ratings) <= 0.1, "Stored ratings are preserved: " + restaurant.name);
      assert.equal(Number(await card.getAttribute("data-review-count")), restaurant.numOfReviews);
    }
    const demo = cards.filter({ hasText: "Demo rating" }).first();
    assert.ok(await demo.count(), "Unreviewed restaurants show an explicitly labelled demo rating");
    await demo.getByRole("button", { name: "Read reviews" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /demo/i);
    await page.screenshot({ path: path.join(directory, "home-reviews.png"), fullPage: false });
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await demo.getByRole("button", { name: "Read reviews" }).evaluate((button) => document.activeElement === button), true, "Closing reviews restores keyboard focus");
    await layout();
    await page.reload();
    await page.waitForFunction((count) => document.querySelectorAll(".restaurant-card").length === count, restaurants.length);
    assert.deepEqual(await cards.locator("h4").allTextContents(), namesBefore);
    assert.deepEqual(await cards.evaluateAll((items) => items.map((item) => item.getAttribute("data-rating"))), ratingsBefore, "Demo ratings remain stable after reload");
    for (const [name, attribute] of [["Sort By ratings", "data-rating"], ["Sort By Reviews", "data-review-count"]]) {
      await page.getByRole("button", { name, exact: true }).click();
      const values = await cards.evaluateAll((items, attr) => items.map((item) => Number(item.getAttribute(attr))), attribute);
      assert.ok(values.every((value, index) => Number.isFinite(value) && (index === 0 || values[index - 1] >= value)), name + " follows displayed values");
    }
    await page.screenshot({ path: path.join(directory, "home-desktop.png"), fullPage: true });
    for (const craving of ["Healthy", "Italian", "Burgers", "Sweets", "Indian"]) {
      const chip = page.getByRole("button", { name: craving, exact: true });
      await chip.click();
      await page.waitForFunction((label) => {
        const categories = [...document.querySelectorAll(".restaurant-category-row > span:first-child")];
        return categories.length > 0 && categories.every((category) => category.textContent === label);
      }, craving);
      assert.equal(await chip.getAttribute("aria-pressed"), "true");
    }
    await page.getByRole("button", { name: "Burgers", exact: true }).click();
    await page.getByRole("button", { name: "Pure Veg", exact: true }).click();
    await page.getByRole("button", { name: "Clear filters", exact: true }).waitFor();
    assert.equal(await cards.count(), 0, "Combined filters show a useful empty state");
    await page.getByRole("button", { name: "Clear filters", exact: true }).click();
    await page.waitForFunction((count) => document.querySelectorAll(".restaurant-card").length === count, restaurants.length);
    await page.getByRole("button", { name: "Pure Veg", exact: true }).click();
    await page.waitForFunction((count) => document.querySelectorAll(".restaurant-card").length === count, restaurants.filter((restaurant) => restaurant.isVeg).length);
    assert.equal(await cards.count(), restaurants.filter((restaurant) => restaurant.isVeg).length);
    await page.getByRole("button", { name: "Show All", exact: true }).click();
    await page.waitForFunction((count) => document.querySelectorAll(".restaurant-card").length === count, restaurants.length);
    assert.equal(await cards.count(), restaurants.length);
    await page.getByRole("textbox", { name: "Search restaurants" }).fill("Green Bowl");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll(".restaurant-card").length === 1);
    await cards.locator("h4").getByRole("link", { name: "Green Bowl Kitchen" }).click();
    await page.getByRole("heading", { name: "Green Bowl Kitchen", exact: true }).waitFor();
    assert.ok(await page.locator(".card-title").count() > 0);
    await page.goto("http://127.0.0.1:5173/");
    await page.waitForFunction((count) => document.querySelectorAll(".restaurant-card").length === count, restaurants.length);
    const mobile = [];
    for (const width of [768, 390, 375]) {
      await page.setViewportSize({ width, height: 900 });
      mobile.push({ viewport: width, ...await layout() });
      if (width === 390) await page.screenshot({ path: path.join(directory, "home-mobile.png"), fullPage: true });
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ status: "passed", restaurants: restaurants.length, desktop, mobile, reviews: "demo disclosure, dialog and Escape verified", sorting: "displayed ratings and counts verified", navigation: "craving filters, empty-state reset, search, vegetarian filter and menu links verified", browserErrors: 0 }, null, 2));
  } finally { await browser.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
