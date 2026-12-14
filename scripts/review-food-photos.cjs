const { chromium } = require("@playwright/test");
const path = require("node:path");
const fs = require("node:fs/promises");
const photos = require("../frontend/public/images/catalogue/sources.json");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
    await page.setContent('<style>body{margin:20px;font:14px system-ui;background:#f6f5ef}.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}article{background:white;padding:10px}img{width:100%;height:175px;object-fit:cover}h3{margin:6px 0}p{font-size:11px;margin:0}</style><div class="grid">' + Object.entries(photos).map(([key, entry]) => '<article><img src="http://127.0.0.1:5173' + entry.path + '"><h3>' + key + '</h3><p>' + escape(entry.title) + '</p></article>').join('') + '</div>');
    await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
    await fs.mkdir(path.resolve(__dirname, "../artifacts"), { recursive: true });
    await page.screenshot({ path: path.resolve(__dirname, "../artifacts/photo-review.png"), fullPage: true });
    console.log(Object.keys(photos).length + " photographs ready for visual review");
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
