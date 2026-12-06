import cors from "cors";
import express from "express";
import helmet from "helmet";
import { getDatabaseStatus } from "./config/db.js";
import { env, hasConfiguredMongoUri } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import adminRoutes from "./routes/adminRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import courseRoutes from "./routes/courseRoutes.js";
import testRoutes from "./routes/testRoutes.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  const allowedOrigins = env.clientUrl
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const host = req.headers["x-forwarded-host"] || req.headers.host;
      const isSameHost =
        Boolean(origin) &&
        Boolean(host) &&
        (origin === `https://${host}` || origin === `http://${host}`);

      if (!origin || isSameHost || allowedOrigins.includes(origin)) {
        callback(null, { origin: true, credentials: true });
        return;
      }
      callback(new Error("CORS origin not allowed"));
    }),
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      ok: true,
      service: "elearning-api",
      environment: env.nodeEnv,
      databaseConfigured: hasConfiguredMongoUri(),
      databaseStatus: getDatabaseStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/courses", courseRoutes);
  app.use("/api/tests", testRoutes);
  app.use("/api/admin", adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
