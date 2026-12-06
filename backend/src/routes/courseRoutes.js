import { Router } from "express";
import {
  createCourse,
  deleteCourse,
  enrollInCourse,
  getCourseById,
  getEnrolledStudents,
  getMyEnrolledCourses,
  listCourses,
  updateCourse,
  updateCourseStatus,
} from "../controllers/courseController.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  courseIdParamSchema,
  createCourseSchema,
  updateCourseSchema,
  updateCourseStatusSchema,
} from "../validators/courseValidators.js";

const router = Router();

router.use(authenticate);

// Student enrolled courses must come before "/:id"
router.get("/enrolled", requireRole("student"), getMyEnrolledCourses);

router.get("/", listCourses);
router.get("/:id", validate(courseIdParamSchema), getCourseById);

// Admin-only course management
router.post("/", requireRole("admin"), validate(createCourseSchema), createCourse);
router.put("/:id", requireRole("admin"), validate(updateCourseSchema), updateCourse);
router.patch(
  "/:id/status",
  requireRole("admin"),
  validate(updateCourseStatusSchema),
  updateCourseStatus,
);
router.delete("/:id", requireRole("admin"), validate(courseIdParamSchema), deleteCourse);
router.get(
  "/:id/students",
  requireRole("admin"),
  validate(courseIdParamSchema),
  getEnrolledStudents,
);

// Student-only course enrollment
router.post(
  "/:id/enroll",
  requireRole("student"),
  validate(courseIdParamSchema),
  enrollInCourse,
);

export default router;
