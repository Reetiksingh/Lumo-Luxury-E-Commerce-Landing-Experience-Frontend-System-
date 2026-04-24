const mongoose = require("mongoose");
const env = require("./env");
const logger = require("./logger");

let isConnected = false;

async function connectDatabase() {
  if (isConnected) return mongoose.connection;

  mongoose.set("strictQuery", true);

  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: env.NODE_ENV !== "production"
  });

  isConnected = true;
  logger.info({ database: "mongo" }, "MongoDB connection established");
  return mongoose.connection;
}

async function disconnectDatabase() {
  if (!isConnected) return;

  await mongoose.connection.close();
  isConnected = false;
  logger.info({ database: "mongo" }, "MongoDB connection closed");
}

module.exports = {
  connectDatabase,
  disconnectDatabase
};
