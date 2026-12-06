import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      ok: false,
      message: err.message,
      ...(err.details ? { errors: err.details } : {}),
    });
  }

  // Invalid JSON payload from express.json()
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({
      ok: false,
      message: "Invalid JSON request body",
    });
  }

  // Mongoose schema validation error
  if (err?.name === "ValidationError") {
    const details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return res.status(400).json({
      ok: false,
      message: "Validation failed",
      errors: details,
    });
  }

  // Mongoose invalid ObjectId cast error
  if (err?.name === "CastError") {
    return res.status(400).json({
      ok: false,
      message: `Invalid ${err.path || "identifier"} format`,
    });
  }

  // MongoDB duplicate unique key error
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = fields.length > 0 ? fields.join(", ") : "record";
    return res.status(409).json({
      ok: false,
      message: `Duplicate ${fieldLabel} already exists`,
    });
  }

  // JWT errors
  if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
    return res.status(401).json({
      ok: false,
      message: "Invalid or expired authentication token",
    });
  }

  if (env.nodeEnv !== "test") {
    console.error("Unhandled error:", err);
  }

  return res.status(500).json({
    ok: false,
    message: "Internal server error",
  });
}
