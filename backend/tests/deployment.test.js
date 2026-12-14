const test = require("node:test");
const assert = require("node:assert/strict");
process.env.SERVE_FRONTEND = "false";
process.env.NODE_ENV = "production";
process.env.FRONTEND_URL = "https://food-genie.example";
process.env.JWT_SECRET = "isolated-deployment-regression-secret";
process.env.JWT_EXPIRE = "1h";
const app = require("../app");
const User = require("../models/user");
const { configure } = require("../../scripts/configure-deployment.cjs");
const vercel = require("../../frontend/vercel.json");

test("Vercel and Render deployment configuration", async (t) => {
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  await t.test("API-only hosting has working health and JSON 404s without a frontend build", async () => {
    assert.deepEqual(await (await fetch(base + "/api/v1/health")).json(), { success: true });
    for (const path of ["/", "/admin", "/api/v1/missing-deployment-route"]) {
      const response = await fetch(base + path);
      assert.equal(response.status, 404);
      assert.equal((await response.json()).success, false);
    }
  });
  await t.test("configured frontend origin supports credentialed CORS", async () => {
    const response = await fetch(base + "/api/v1/health", { headers: { Origin: process.env.FRONTEND_URL } });
    assert.equal(response.headers.get("access-control-allow-origin"), process.env.FRONTEND_URL);
    assert.equal(response.headers.get("access-control-allow-credentials"), "true");
    const other = await fetch(base + "/api/v1/health", { headers: { Origin: "https://unrelated.example" } });
    assert.equal(other.headers.get("access-control-allow-origin"), null);
  });
  await t.test("production login cookies are secure, HttpOnly, host-only and cleared on logout", async () => {
    t.mock.method(User, "exists", async () => null);
    t.mock.method(User.prototype, "save", async function () { return this; });
    const response = await fetch(base + "/api/v1/users/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Deploy Test", email: "deploy@example.test", phoneNumber: "9876543210", password: "DeployTest123!", passwordConfirm: "DeployTest123!" }) });
    assert.equal(response.status, 201);
    const cookie = response.headers.get("set-cookie");
    for (const attribute of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/"]) assert.ok(cookie.includes(attribute));
    assert.ok(!cookie.includes("Domain="));
    const logout = await fetch(base + "/api/v1/users/logout");
    assert.match(logout.headers.get("set-cookie"), /jwt=;/);
    assert.ok(logout.headers.get("set-cookie").includes("Secure"));
  });
  await t.test("proxy URL setup preserves rewrite order and rejects malformed destinations", () => {
    const original = structuredClone(vercel);
    const configured = configure(vercel, "https://food-genie-test.onrender.com");
    assert.deepEqual(configured.rewrites, [
      { source: "/api/:path*", destination: "https://food-genie-test.onrender.com/api/:path*" },
      { source: "/uploads/:path*", destination: "https://food-genie-test.onrender.com/uploads/:path*" },
      { source: "/(.*)", destination: "/index.html" },
    ]);
    assert.deepEqual(vercel, original);
    for (const value of ["", "http://service.onrender.com", "https://service.onrender.com/api", "https://user:pass@service.onrender.com", "https://service.onrender.com?bad=1", "https://YOUR-RENDER-SERVICE.onrender.com", "https://YOUR-BACKEND-PROJECT.vercel.app"]) assert.throws(() => configure(vercel, value));
    assert.equal(configure(vercel, "https://food-genie-api.vercel.app").rewrites[0].destination, "https://food-genie-api.vercel.app/api/:path*");
  });
});
