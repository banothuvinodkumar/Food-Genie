const path = require("node:path");
const fs = require("node:fs/promises");
require("../../backend/node_modules/dotenv").config({ path: path.join(__dirname, "../../backend/config/config.env") });
const mongoose = require("../../backend/node_modules/mongoose");
const { seedCatalogue } = require("../../backend/services/catalogueService");
const User = require("../../backend/models/user");
module.exports = async () => {
  await fs.mkdir(path.join(__dirname, "../../artifacts"), { recursive: true });
  const dbName = process.env.E2E_DATABASE;
  if (!/^foodproject_e2e_\d+$/.test(dbName)) throw new Error("Refusing to use a non-isolated browser test database");
  await mongoose.connect(process.env.DB_LOCAL_URI, { dbName, serverSelectionTimeoutMS: 10000 });
  try {
    await seedCatalogue();
    await User.create({ name: "Test Admin", email: "admin@example.com", password: "TestAdmin123!", passwordConfirm: "TestAdmin123!", phoneNumber: "9876543210", role: "admin", avatar: { public_id: "default", url: "/images/images.png" } });
  } finally { await mongoose.disconnect(); }
  return async () => {
    await mongoose.connect(process.env.DB_LOCAL_URI, { dbName });
    try {
      if (mongoose.connection.name !== dbName) throw new Error("Unexpected cleanup database");
      for (const user of await User.find({ "avatar.url": /^\/uploads\/avatars\// })) {
        const name = path.basename(user.avatar.url);
        if (/^[a-f0-9-]+\.(png|jpeg|webp|gif)$/.test(name)) await fs.rm(path.join(__dirname, "../../backend/uploads/avatars", name), { force: true });
      }
      await mongoose.connection.dropDatabase();
    } finally { await mongoose.disconnect(); }
  };
};
