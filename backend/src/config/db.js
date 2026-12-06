import mongoose from "mongoose";
import { env, hasConfiguredMongoUri } from "./env.js";

// Strip $-prefixed query operators from untrusted filter values (NoSQL injection defense)
mongoose.set("sanitizeFilter", true);

const globalCache = globalThis.__mongooseCache || {
  conn: null,
  promise: null,
};
globalThis.__mongooseCache = globalCache;

/**
 * Establishes a single reusable Mongoose connection pool to MongoDB Atlas
 * (cached on globalThis so Vercel serverless invocations reuse warm pools).
 */
export async function connectDatabase() {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  if (!hasConfiguredMongoUri()) {
    throw new Error("MONGODB_URI is not configured in backend/.env");
  }

  if (!globalCache.promise) {
    globalCache.promise = mongoose
      .connect(env.mongodbUri, {
        maxPoolSize: 10,
        minPoolSize: 0,
        maxIdleTimeMS: 300_000,
        serverSelectionTimeoutMS: 5_000,
        connectTimeoutMS: 5_000,
        socketTimeoutMS: 30_000,
        bufferCommands: false,
      })
      .then((mongooseInstance) => mongooseInstance.connection);
  }

  try {
    globalCache.conn = await globalCache.promise;
  } catch (err) {
    globalCache.promise = null;
    globalCache.conn = null;
    throw err;
  }

  return globalCache.conn;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  globalCache.conn = null;
  globalCache.promise = null;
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
