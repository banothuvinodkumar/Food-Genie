const mongoose = require("mongoose");

let connecting;
const connectDatabase = () => {
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose);
  if (connecting) return connecting;
  connecting = mongoose
    .connect(process.env.DB_LOCAL_URI, {
      serverSelectionTimeoutMS: 10000,
      ...(process.env.VERCEL ? { maxPoolSize: 5 } : {}),
      ...(process.env.MONGODB_DATABASE ? { dbName: process.env.MONGODB_DATABASE } : {}),
    })
    .then((con) => {
      console.log(
        `MongoDB Database connected with HOST:${con.connection.host}`
      );
      return con;
    }).finally(() => { connecting = undefined; });
  return connecting;
};
module.exports = connectDatabase;
