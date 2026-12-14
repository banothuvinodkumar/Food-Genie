const fs = require("node:fs");
const path = require("node:path");

function configure(config, value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Provide your public HTTPS backend origin, for example https://your-api.vercel.app"); }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/" || /YOUR-(RENDER-SERVICE|BACKEND-PROJECT)/i.test(url.hostname)) throw new Error("Use only the real HTTPS backend origin, without credentials, /api, a path, query or fragment.");
  const result = structuredClone(config);
  for (const rewrite of result.rewrites) {
    if (rewrite.source === "/api/:path*") rewrite.destination = url.origin + "/api/:path*";
    if (rewrite.source === "/uploads/:path*") rewrite.destination = url.origin + "/uploads/:path*";
  }
  return result;
}
module.exports = { configure };
if (require.main === module) {
  try {
    const file = path.resolve(__dirname, "../frontend/vercel.json");
    const config = configure(JSON.parse(fs.readFileSync(file, "utf8")), process.argv[2]);
    fs.writeFileSync(file, JSON.stringify(config, null, 2) + "\n");
    console.log("Vercel API/upload rewrites configured. Commit frontend/vercel.json, push, and redeploy Vercel. Leave VITE_API_URL unset.");
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
