const test = require("node:test");
const assert = require("node:assert/strict");
process.env.VERCEL = "1";
process.env.DB_LOCAL_URI = "mongodb://test.invalid/vercel";
const mongoose = require("mongoose");
const app = require("../app");
const connect = require("../config/database");
const connected = { connection: { host: "mock-atlas" } };

test("Vercel database startup and connection reuse", async (t) => {
  await t.test("concurrent cold requests share one pending connection", async (t) => {
    let resolve;
    const pending = new Promise((done) => { resolve = done; });
    const connection = t.mock.method(mongoose, "connect", () => pending);
    const first = connect(), second = connect();
    assert.equal(first, second);
    assert.equal(connection.mock.callCount(), 1);
    assert.equal(connection.mock.calls[0].arguments[1].maxPoolSize, 5);
    resolve(connected);
    assert.equal(await first, connected);
    await second;
  });
  await t.test("warm instances reuse an established connection", async (t) => {
    const previousState = mongoose.connection._readyState;
    mongoose.connection._readyState = 1;
    try {
      const connection = t.mock.method(mongoose, "connect", async () => connected);
      await connect();
      assert.equal(connection.mock.callCount(), 0);
    } finally { mongoose.connection._readyState = previousState; }
  });
  await t.test("database failures produce a safe 503 and the next request retries", async (t) => {
    let calls = 0;
    t.mock.method(mongoose, "connect", async () => {
      if (++calls === 1) throw new Error("Sensitive database connection details");
      return connected;
    });
    const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const url = `http://127.0.0.1:${server.address().port}/api/v1/health`;
    const first = await fetch(url);
    assert.equal(first.status, 503);
    assert.deepEqual(await first.json(), { success: false, message: "Database unavailable. Please try again shortly." });
    const second = await fetch(url);
    assert.equal(second.status, 200);
    assert.equal((await second.json()).success, true);
    assert.equal(calls, 2);
  });
});
