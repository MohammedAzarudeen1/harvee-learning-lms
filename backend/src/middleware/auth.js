import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";

export const AUTH_COOKIE_NAME = "elearning_session";

function parseCookies(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== "string") return {};
  const cookies = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

/**
 * Verifies the session JWT (from HttpOnly cookie or Bearer header) and attaches req.user.
 */
export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    let token = "";

    if (authHeader.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    } else {
      const cookies = parseCookies(req.headers.cookie);
      token = cookies[AUTH_COOKIE_NAME] || "";
    }

    if (!token) {
      throw new UnauthorizedError("Authentication token is missing");
    }

    if (!env.jwtSecret) {
      throw new Error("JWT_SECRET is not configured");
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub).select("_id name email role");
    if (!user) {
      throw new UnauthorizedError("User account no longer exists");
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };
    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
      next(new UnauthorizedError("Invalid or expired authentication token"));
      return;
    }
    next(err);
  }
}

/**
 * Enforces role-based access control on authenticated routes.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      next(new UnauthorizedError("Authentication required"));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError("Access denied for your role"));
      return;
    }
    next();
  };
}
