import { Router } from "express";
import {
  addQuestion,
  createTest,
  deleteQuestion,
  deleteTest,
  getAttemptReview,
  getMyTestHistory,
  getTestDetails,
  listTests,
  startTest,
  submitTest,
  updateTest,
  updateTestStatus,
} from "../controllers/testController.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  addQuestionSchema,
  attemptIdParamSchema,
  createTestSchema,
  questionDeleteParamSchema,
  submitTestSchema,
  testIdParamSchema,
  updateTestSchema,
  updateTestStatusSchema,
} from "../validators/testValidators.js";

const router = Router();

router.use(authenticate);

// Student history & attempt review must come before "/:id"
router.get("/history", requireRole("student"), getMyTestHistory);
router.get("/attempts/:attemptId", validate(attemptIdParamSchema), getAttemptReview);

router.get("/", listTests);
router.get("/:id", validate(testIdParamSchema), getTestDetails);

// Admin test & question management
router.post("/", requireRole("admin"), validate(createTestSchema), createTest);
router.put("/:id", requireRole("admin"), validate(updateTestSchema), updateTest);
router.patch(
  "/:id/status",
  requireRole("admin"),
  validate(updateTestStatusSchema),
  updateTestStatus,
);
router.delete("/:id", requireRole("admin"), validate(testIdParamSchema), deleteTest);
router.post(
  "/:id/questions",
  requireRole("admin"),
  validate(addQuestionSchema),
  addQuestion,
);
router.delete(
  "/:id/questions/:questionId",
  requireRole("admin"),
  validate(questionDeleteParamSchema),
  deleteQuestion,
);

// Student test attendance & submission
router.post(
  "/:id/start",
  requireRole("student"),
  validate(testIdParamSchema),
  startTest,
);
router.post(
  "/:id/submit",
  requireRole("student"),
  validate(submitTestSchema),
  submitTest,
);

export default router;
