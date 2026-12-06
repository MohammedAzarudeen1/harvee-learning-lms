import mongoose from "mongoose";
import { env, hasConfiguredMongoUri } from "./env.js";

// Strip $-prefixed query operators from untrusted filter values (NoSQL injection defense)
mongoose.set("sanitizeFilter", true);

let isConnected = false;

/**
 * Establishes a single reusable Mongoose connection pool to MongoDB Atlas.
 */
export async function connectDatabase() {
  if (isConnected || mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!hasConfiguredMongoUri()) {
    throw new Error("MONGODB_URI is not configured in backend/.env");
  }

  await mongoose.connect(env.mongodbUri, {
    // Conservative pool size for a single-instance Express API on Atlas
    maxPoolSize: 20,
    minPoolSize: 2,
    // Release idle connections after 5 minutes to avoid wasted Atlas memory
    maxIdleTimeMS: 300_000,
    // Fail fast if Atlas replica set primary cannot be reached
    serverSelectionTimeoutMS: 5_000,
    connectTimeoutMS: 5_000,
    // Bound individual query socket wait times for OLTP endpoints
    socketTimeoutMS: 30_000,
  });

  isConnected = true;
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

export function getDatabaseStatus() {
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return states[mongoose.connection.readyState] || "unknown";
}
