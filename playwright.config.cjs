const { defineConfig } = require("@playwright/test");
const path = require("node:path");
process.env.E2E_DATABASE ||= "foodproject_e2e_" + process.pid;
module.exports = defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  reporter: "list",
  globalSetup: require.resolve("./tests/e2e/setup.cjs"),
  use: { baseURL: "http://127.0.0.1:5175", channel: "chrome", headless: true, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: [
    { command: "node backend/server.js", url: "http://127.0.0.1:4100/api/v1/health", timeout: 45000, env: {
      PORT: "4100", MONGODB_DATABASE: process.env.E2E_DATABASE, NODE_ENV: "DEVELOPMENT", AUTO_SEED: "false", AVATAR_STORAGE: "local",
      JWT_SECRET: "isolated-browser-test-secret", JWT_EXPIRE: "1h", FRONTEND_URL: "http://127.0.0.1:5175", STRIPE_SECRET_KEY: "",
      AI_RECOMMENDATIONS_ENABLED: "false",
    } },
    { command: "node node_modules/vite/bin/vite.js --host 127.0.0.1", cwd: path.join(__dirname, "frontend"), url: "http://127.0.0.1:5175", timeout: 30000,
      env: { VITE_DEV_PORT: "5175", API_PROXY_TARGET: "http://127.0.0.1:4100", VITE_API_URL: "" } },
  ],
});
