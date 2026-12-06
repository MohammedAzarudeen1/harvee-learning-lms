import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  getCurrentUser,
  login,
  logout,
  register,
} from "../controllers/authController.js";
import { env } from "../config/env.js";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { loginSchema, registerSchema } from "../validators/authValidators.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === "test",
  message: {
    ok: false,
    message: "Too many authentication attempts. Please try again in 15 minutes.",
  },
});

router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);
router.post("/logout", logout);
router.get("/me", authenticate, getCurrentUser);

export default router;
