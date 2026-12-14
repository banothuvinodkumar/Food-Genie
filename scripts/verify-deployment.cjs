const assert = require("node:assert/strict");
async function main() {
  const origin = new URL(process.argv[2]);
  if (origin.protocol !== "https:" || origin.pathname !== "/" || origin.search || origin.hash || origin.username || origin.password) throw new Error("Provide the deployed frontend HTTPS origin without a path or credentials.");
  const get = (route) => fetch(new URL(route, origin), { signal: AbortSignal.timeout(90000) });
  const health = await get("/api/v1/health");
  assert.equal(health.status, 200, "Render health through Vercel");
  assert.equal((await health.json()).success, true);
  const catalogue = await get("/api/v1/eats/stores");
  assert.equal(catalogue.status, 200, "Catalogue API through Vercel");
  const { restaurants } = await catalogue.json();
  assert.ok(Array.isArray(restaurants) && restaurants.length > 0, "Expected a populated catalogue");
  const image = await get("/images/genie-mark.svg");
  assert.equal(image.status, 200);
  assert.match(image.headers.get("content-type") || "", /^image\//);
  for (const route of ["/genie", "/checkout", "/admin"]) {
    const response = await get(route);
    assert.equal(response.status, 200, route + " SPA fallback");
    assert.match(await response.text(), /<div id="root"><\/div>/);
  }
  const missing = await get("/api/v1/deployment-check-missing-route");
  assert.equal(missing.status, 404, "Unknown API routes remain JSON 404s");
  assert.equal((await missing.json()).success, false);
  console.log(JSON.stringify({ status: "passed", frontend: origin.origin, restaurants: restaurants.length, apiProxy: "passed", staticImage: "passed", spaRoutes: "passed", authenticatedWorkflows: "Verify signup, login persistence, COD and admin actions in the browser." }, null, 2));
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
