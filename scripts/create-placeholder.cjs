const { chromium } = require("@playwright/test");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 440 } });
    await page.goto(pathToFileURL(path.resolve(__dirname, "../frontend/public/images/food-placeholder.svg")).href);
    await page.screenshot({ path: path.resolve(__dirname, "../frontend/public/images/menu-food.png") });
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
