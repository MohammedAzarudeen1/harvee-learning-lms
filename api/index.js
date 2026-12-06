import { createApp } from "../backend/src/app.js";
import { connectDatabase } from "../backend/src/config/db.js";
import { hasConfiguredMongoUri } from "../backend/src/config/env.js";

const app = createApp();

export default async function handler(req, res) {
  const isHealthCheck = req.url?.startsWith("/api/health");
  if (!isHealthCheck || hasConfiguredMongoUri()) {
    try {
      await connectDatabase();
    } catch (err) {
      console.error("Database connection error:", err.message);
      if (!isHealthCheck) {
        res.status(500).json({ ok: false, message: "Database connection failed" });
        return;
      }
    }
  }
  return app(req, res);
}
