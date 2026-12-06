import { Router } from "express";
import { getAdminDashboard } from "../controllers/adminController.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

router.use(authenticate, requireRole("admin"));
router.get("/dashboard", getAdminDashboard);

export default router;
