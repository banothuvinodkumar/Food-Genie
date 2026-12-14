const mongoose = require("mongoose");

const connectDatabase = () => {
  return mongoose
    .connect(process.env.DB_LOCAL_URI, {
      serverSelectionTimeoutMS: 10000,
      ...(process.env.MONGODB_DATABASE ? { dbName: process.env.MONGODB_DATABASE } : {}),
    })
    .then((con) => {
      console.log(
        `MongoDB Database connected with HOST:${con.connection.host}`
      );
    });
};
module.exports = connectDatabase;
