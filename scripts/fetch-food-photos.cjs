const fs = require("node:fs/promises");
const path = require("node:path");
const plan = require("./food-photo-plan.json");
const directory = path.resolve(__dirname, "../frontend/public/images/catalogue");
const manifestPath = path.join(directory, "sources.json");
const headers = { "User-Agent": "FoodProjectCatalogue/1.0 (educational food ordering application)" };
async function request(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
      if (response.ok) return response;
      if (![429, 502, 503, 504].includes(response.status)) throw new Error("HTTP " + response.status);
    } catch (error) { if (attempt === 3) throw error; }
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  throw new Error("Image host is temporarily unavailable");
}
const plain = (value = "") => value.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#(?:160|xA0);/g, " ").trim();
async function main() {
  await fs.mkdir(directory, { recursive: true });
  let manifest = {};
  try { manifest = JSON.parse(await fs.readFile(manifestPath, "utf8")); } catch {}
  for (const entry of plan) {
    if (manifest[entry.key] && (!entry.title || entry.title === manifest[entry.key].title) && !process.argv.includes("--refresh")) continue;
    const endpoint = new URL("https://commons.wikimedia.org/w/api.php");
    endpoint.search = new URLSearchParams({ action: "query", format: "json", generator: "search", gsrsearch: entry.query, gsrnamespace: "6", gsrlimit: "5", prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "960" });
    if (entry.title) endpoint.search = new URLSearchParams({ action: "query", format: "json", titles: entry.title, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "960" });
    try {
      const response = await request(endpoint);
      if (!response.ok) throw new Error("Metadata HTTP " + response.status);
      const data = await response.json();
      const candidates = Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index)
        .filter((page) => /\.(jpe?g|png|webp)$/i.test(page.title))
        .filter((page) => /CC BY|CC0|Public domain/i.test(page.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value || ""));
      if (!candidates.length) throw new Error("No usable photo found for " + entry.query);
      const selected = candidates[entry.candidate || 0];
      const info = selected.imageinfo[0];
      const imageResponse = await request(info.thumburl || info.url);
      if (!imageResponse.ok) throw new Error("Image HTTP " + imageResponse.status);
      const type = imageResponse.headers.get("content-type") || "";
      const extension = type.includes("png") ? "png" : type.includes("webp") ? "webp" : type.includes("jpeg") ? "jpg" : null;
      if (!extension) throw new Error("Unexpected image format " + type);
      const filename = entry.key + "." + extension;
      const bytes = Buffer.from(await imageResponse.arrayBuffer());
      await fs.writeFile(path.join(directory, filename), bytes);
      const meta = info.extmetadata;
      manifest[entry.key] = {
        path: "/images/catalogue/" + filename, title: selected.title, source: info.descriptionurl,
        author: plain(meta.Artist?.value), license: plain(meta.LicenseShortName?.value), licenseUrl: meta.LicenseUrl?.value || "https://creativecommons.org/publicdomain/zero/1.0/",
        original: info.url, changes: "Downloaded Wikimedia thumbnail; displayed with CSS object-fit cropping.",
      };
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
      console.log(entry.key + ": " + selected.title + " (" + Math.round(bytes.length / 1024) + " KB)");
    } catch (error) { console.error(entry.key + ": " + error.message); process.exitCode = 1; }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  const rows = Object.values(manifest).map((entry) => "| [" + entry.title.replaceAll("|", " ") + "](" + entry.source + ") | " + entry.author.replaceAll("|", " ") + " | [" + entry.license + "](" + entry.licenseUrl + ") | " + entry.path + " |");
  await fs.writeFile(path.join(directory, "CREDITS.md"), "# Catalogue photo credits\n\nCuisine and dish photographs are representative images, not photographs of the named restaurant premises. Files are downloaded thumbnails and may be cropped by the interface.\n\n| Photograph | Author | Licence | Local asset |\n|---|---|---|---|\n" + rows.join("\n") + "\n");
  const escape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
  const htmlRows = Object.values(manifest).map((entry) => '<tr><td><img loading="lazy" src="' + escape(entry.path) + '" alt=""><br><a href="' + escape(entry.source) + '">' + escape(entry.title) + '</a></td><td>' + escape(entry.author) + '</td><td><a href="' + escape(entry.licenseUrl) + '">' + escape(entry.license) + '</a></td></tr>');
  await fs.writeFile(path.join(directory, "credits.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Photo credits — OrderIt</title><style>body{font:16px/1.6 system-ui;max-width:1100px;margin:40px auto;padding:0 20px;color:#24362b}table{border-collapse:collapse;width:100%}td,th{padding:16px;text-align:left;border-bottom:1px solid #ddd}img{width:150px;height:100px;object-fit:cover;border-radius:8px}a{color:#137542}</style><a href="/">Back to restaurants</a><h1>Photo credits</h1><p>Representative cuisine and dish photographs from Wikimedia Commons. These are not photographs of the named restaurant premises. Images are downloaded thumbnails and may be cropped to fit the cards. Each photograph retains its licence below; no endorsement is implied.</p><table><thead><tr><th>Photograph</th><th>Photographer</th><th>Licence</th></tr></thead><tbody>' + htmlRows.join('') + '</tbody></table></html>');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
