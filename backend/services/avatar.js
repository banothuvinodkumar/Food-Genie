const path = require("path");
const fs = require("fs/promises");
const crypto = require("crypto");
const cloudinary = require("../config/cloudinary");
const ErrorHandler = require("../utils/errorHandler");
exports.saveAvatar = async (value) => {
  if (!value || value === "/images/images.png") return { public_id: "default", url: "/images/images.png" };
  const match = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) throw new ErrorHandler("Choose a PNG, JPEG, WebP or GIF image", 400);
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 5 * 1024 * 1024) throw new ErrorHandler("Avatar must be 5 MB or smaller", 413);
  if (process.env.AVATAR_STORAGE === "cloudinary") {
    const result = await cloudinary.uploader.upload(value, { folder: "avatars", width: 150, crop: "scale" });
    return { public_id: result.public_id, url: result.secure_url };
  }
  const name = crypto.randomUUID() + "." + match[1];
  const directory = path.join(__dirname, "../uploads/avatars");
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, name), buffer);
  return { public_id: name, url: "/uploads/avatars/" + name };
};
