import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AUTH_COOKIE_NAME } from "../middleware/auth.js";
import { User } from "../models/User.js";
import { ConflictError, UnauthorizedError } from "../utils/errors.js";

function signAuthToken(user) {
  if (!env.jwtSecret) {
    throw new Error("JWT_SECRET is not configured");
  }
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn },
  );
}

function getAuthCookieOptions() {
  const isProd = env.nodeEnv === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 24 * 60 * 60 * 1000,
  };
}

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Role is hardcoded to 'student' to prevent self-registration privilege escalation
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: "student",
    });

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.status(201).json({
      ok: true,
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.status(200).json({
      ok: true,
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite: "lax",
    path: "/",
  });
  res.status(200).json({
    ok: true,
    message: "Signed out successfully",
  });
}

export function getCurrentUser(req, res) {
  res.status(200).json({
    ok: true,
    user: req.user,
  });
}
