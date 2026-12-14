const assert = require("node:assert/strict");
const test = require("node:test");

// Exercise the real Express parsers and signup route without external writes.
process.env.STRIPE_SECRET_KEY = "sk_test_upload_regression";
process.env.JWT_EXPIRES_TIME = "1";
process.env.JWT_SECRET = "upload-regression-secret";
process.env.JWT_EXPIRE = "1h";
process.env.AVATAR_STORAGE = "cloudinary";

const app = require("../app");
const User = require("../models/user");
const cloudinary = require("../config/cloudinary");

test("signup accepts avatar JSON and reports oversized requests clearly", async (t) => {
  const upload = t.mock.method(cloudinary.uploader, "upload", async () => ({
    public_id: "test-avatar",
    secure_url: "https://example.com/avatar.png",
  }));
  t.mock.method(User, "exists", async () => null);
  const save = t.mock.method(User.prototype, "save", async function () { return this; });
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/users/signup`;
  const signup = (avatar) => fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Upload Test",
      email: "upload@example.com",
      password: "test-password",
      passwordConfirm: "test-password",
      phoneNumber: "1234567890",
      avatar,
    }),
  });

  await t.test("a 5 MB image reaches the upload controller", async () => {
    const avatar = `data:image/png;base64,${Buffer.alloc(5 * 1024 * 1024).toString("base64")}`;
    const response = await signup(avatar);
    assert.equal(response.status, 201);
    assert.equal((await response.json()).success, true);
    assert.equal(upload.mock.calls[0].arguments[0], avatar);
    assert.equal(save.mock.calls[0].this.avatar.public_id, "test-avatar");
  });

  await t.test("signup without an uploaded image still works", async () => {
    const response = await signup("/images/images.png");
    assert.equal(response.status, 201);
    assert.equal((await response.json()).data.user.avatar.public_id, "default");
    assert.equal(upload.mock.calls.length, 1);
  });

  for (const mode of ["DEVELOPMENT", "PRODUCTION"]) {
    await t.test(`oversized JSON returns a readable 413 in ${mode}`, async () => {
      process.env.NODE_ENV = mode;
      const response = await signup("a".repeat(8 * 1024 * 1024));
      assert.equal(response.status, 413);
      const data = await response.json();
      assert.equal(data.success, false);
      assert.match(data.message, /5 MB/);
      assert.equal(upload.mock.calls.length, 1);
      assert.equal(save.mock.calls.length, 2);
    });
  }
});
