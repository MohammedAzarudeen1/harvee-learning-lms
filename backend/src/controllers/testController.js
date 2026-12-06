import mongoose from "mongoose";
import {
  Course,
  Enrollment,
  Question,
  Test,
  TestAttempt,
} from "../models/index.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../utils/errors.js";

const TIMER_GRACE_MS = 5_000;

function serializeTest(test, extras = {}) {
  return {
    id: test._id.toString(),
    courseId:
      test.course?._id?.toString?.() || test.course?.toString?.() || test.course,
    ...(test.course?.title ? { courseTitle: test.course.title } : {}),
    title: test.title,
    description: test.description || "",
    durationMinutes: test.durationMinutes,
    isActive: test.isActive,
    createdAt: test.createdAt,
    updatedAt: test.updatedAt,
    ...extras,
  };
}

function serializeQuestionPublic(q) {
  return {
    id: q._id.toString(),
    prompt: q.prompt,
    options: q.options,
  };
}

function serializeQuestionAdmin(q) {
  return {
    id: q._id.toString(),
    prompt: q.prompt,
    options: q.options,
    correctOptionIndex: q.correctOptionIndex,
  };
}

export async function listTests(req, res, next) {
  try {
    const isAdmin = req.user.role === "admin";
    if (
      req.query.courseId !== undefined &&
      (typeof req.query.courseId !== "string" || !mongoose.isValidObjectId(req.query.courseId))
    ) {
      throw new BadRequestError("Invalid courseId filter");
    }
    const courseFilter = {
      deletedAt: null,
      ...(req.query.courseId ? { course: req.query.courseId } : {}),
    };

    if (isAdmin) {
      const tests = await Test.find(courseFilter)
        .populate("course", "title status")
        .sort({ createdAt: -1 })
        .lean();

      const testIds = tests.map((t) => t._id);
      const qCounts =
        testIds.length > 0
          ? await Question.aggregate([
              { $match: { test: { $in: testIds } } },
              { $group: { _id: "$test", count: { $sum: 1 } } },
            ])
          : [];
      const qMap = new Map(qCounts.map((q) => [q._id.toString(), q.count]));

      return res.status(200).json({
        ok: true,
        tests: tests.map((t) =>
          serializeTest(t, { questionCount: qMap.get(t._id.toString()) || 0 }),
        ),
      });
    }

    // Student view: only active tests inside active courses the student is enrolled in
    const enrollments = await Enrollment.find({ student: req.user.id })
      .select("course")
      .lean();
    const enrolledCourseIds = enrollments.map((e) => e.course);
    if (enrolledCourseIds.length === 0) {
      return res.status(200).json({ ok: true, tests: [] });
    }

    const activeCourses = await Course.find({
      _id: mongoose.trusted({ $in: enrolledCourseIds }),
      status: "active",
      deletedAt: null,
    })
      .select("_id")
      .lean();
    const activeCourseIds = activeCourses.map((c) => c._id);
    if (activeCourseIds.length === 0) {
      return res.status(200).json({ ok: true, tests: [] });
    }

    let targetCourseIds = activeCourseIds;
    if (req.query.courseId) {
      targetCourseIds = activeCourseIds.filter(
        (id) => id.toString() === req.query.courseId,
      );
      if (targetCourseIds.length === 0) {
        return res.status(200).json({ ok: true, tests: [] });
      }
    }

    const filter = {
      course: mongoose.trusted({ $in: targetCourseIds }),
      isActive: true,
      deletedAt: null,
    };

    const tests = await Test.find(filter)
      .populate("course", "title status")
      .sort({ createdAt: -1 })
      .lean();

    const testIds = tests.map((t) => t._id);
    const [qCounts, attempts] = await Promise.all([
      testIds.length > 0
        ? Question.aggregate([
            { $match: { test: { $in: testIds } } },
            { $group: { _id: "$test", count: { $sum: 1 } } },
          ])
        : [],
      testIds.length > 0
        ? TestAttempt.find({
            student: req.user.id,
            test: mongoose.trusted({ $in: testIds }),
          })
            .select("test status score totalQuestions percentage submittedAt expiresAt")
            .lean()
        : [],
    ]);

    const qMap = new Map(qCounts.map((q) => [q._id.toString(), q.count]));
    const attemptMap = new Map(attempts.map((a) => [a.test.toString(), a]));

    return res.status(200).json({
      ok: true,
      tests: tests.map((t) => {
        const id = t._id.toString();
        const attempt = attemptMap.get(id);
        return serializeTest(t, {
          questionCount: qMap.get(id) || 0,
          attemptStatus: attempt?.status || "not_started",
          attemptId: attempt?._id?.toString() || null,
          score: attempt?.status === "submitted" ? attempt.score : null,
          totalQuestions: attempt?.status === "submitted" ? attempt.totalQuestions : null,
          percentage: attempt?.status === "submitted" ? attempt.percentage : null,
        });
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function getTestDetails(req, res, next) {
  try {
    const test = await Test.findById(req.params.id)
      .populate("course", "title status deletedAt")
      .lean();
    if (!test || test.deletedAt) {
      throw new NotFoundError("Test not found");
    }

    if (req.user.role === "admin") {
      const questions = await Question.find({ test: test._id })
        .select("+correctOptionIndex")
        .sort({ createdAt: 1 })
        .lean();
      return res.status(200).json({
        ok: true,
        test: serializeTest(test, {
          questionCount: questions.length,
          questions: questions.map(serializeQuestionAdmin),
        }),
      });
    }

    // Student check: must be enrolled in the course and test/course must be active
    const enrollment = await Enrollment.findOne({
      student: req.user.id,
      course: test.course?._id || test.course,
    }).lean();
    if (!enrollment) {
      throw new ForbiddenError("You must be enrolled in this course to view its tests");
    }
    if (!test.isActive || test.course?.deletedAt || test.course?.status !== "active") {
      throw new NotFoundError("Test is not currently active");
    }

    const [questionCount, attempt] = await Promise.all([
      Question.countDocuments({ test: test._id }),
      TestAttempt.findOne({ test: test._id, student: req.user.id }).lean(),
    ]);

    return res.status(200).json({
      ok: true,
      test: serializeTest(test, {
        questionCount,
        attemptStatus: attempt?.status || "not_started",
        attemptId: attempt?._id?.toString() || null,
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function createTest(req, res, next) {
  try {
    const { courseId, title, description, durationMinutes, isActive } = req.body;
    const course = await Course.findOne({ _id: courseId, deletedAt: null })
      .select("_id title")
      .lean();
    if (!course) {
      throw new NotFoundError("Associated course not found");
    }

    const test = await Test.create({
      course: course._id,
      title,
      description: description || "",
      durationMinutes,
      isActive: isActive ?? true,
      createdBy: req.user.id,
    });

    res.status(201).json({
      ok: true,
      test: serializeTest(test, { courseTitle: course.title, questionCount: 0 }),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateTest(req, res, next) {
  try {
    const test = await Test.findOneAndUpdate(
      { _id: req.params.id, deletedAt: null },
      { $set: req.body },
      { new: true, runValidators: true },
    )
      .populate("course", "title")
      .lean();

    if (!test) {
      throw new NotFoundError("Test not found");
    }

    res.status(200).json({
      ok: true,
      test: serializeTest(test),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateTestStatus(req, res, next) {
  try {
    const test = await Test.findOneAndUpdate(
      { _id: req.params.id, deletedAt: null },
      { $set: { isActive: req.body.isActive } },
      { new: true, runValidators: true },
    )
      .populate("course", "title")
      .lean();

    if (!test) {
      throw new NotFoundError("Test not found");
    }

    res.status(200).json({
      ok: true,
      test: serializeTest(test),
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteTest(req, res, next) {
  try {
    const test = await Test.findOne({
      _id: req.params.id,
      deletedAt: null,
    }).lean();
    if (!test) {
      throw new NotFoundError("Test not found");
    }

    const attemptCount = await TestAttempt.countDocuments({ test: test._id });
    if (attemptCount > 0) {
      await Test.updateOne(
        { _id: test._id },
        { $set: { deletedAt: new Date(), isActive: false } },
      );

      res.status(200).json({
        ok: true,
        archived: true,
        message: "Test archived to preserve student attempt history",
      });
      return;
    }

    await Promise.all([
      Test.deleteOne({ _id: test._id }),
      Question.deleteMany({ test: test._id }),
      Enrollment.updateMany(
        { completedTests: test._id },
        { $pull: { completedTests: test._id } },
      ),
    ]);

    res.status(200).json({
      ok: true,
      archived: false,
      message: "Test deleted successfully",
    });
  } catch (err) {
    next(err);
  }
}

export async function addQuestion(req, res, next) {
  try {
    const test = await Test.findOne({ _id: req.params.id, deletedAt: null })
      .select("_id")
      .lean();
    if (!test) {
      throw new NotFoundError("Test not found");
    }

    const { prompt, options, correctOptionIndex } = req.body;
    const question = await Question.create({
      test: test._id,
      prompt,
      options,
      correctOptionIndex,
    });

    res.status(201).json({
      ok: true,
      question: serializeQuestionAdmin(question),
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteQuestion(req, res, next) {
  try {
    const deleted = await Question.findOneAndDelete({
      _id: req.params.questionId,
      test: req.params.id,
    }).lean();

    if (!deleted) {
      throw new NotFoundError("Question not found for this test");
    }

    res.status(200).json({
      ok: true,
      message: "Question deleted successfully",
    });
  } catch (err) {
    next(err);
  }
}

export async function startTest(req, res, next) {
  try {
    const test = await Test.findById(req.params.id)
      .populate("course", "title status deletedAt")
      .lean();
    if (!test) {
      throw new NotFoundError("Test not found");
    }
    if (
      test.deletedAt ||
      !test.isActive ||
      test.course?.deletedAt ||
      test.course?.status !== "active"
    ) {
      throw new BadRequestError("This test is currently inactive");
    }

    const courseId = test.course?._id || test.course;
    const enrollment = await Enrollment.findOne({
      student: req.user.id,
      course: courseId,
    }).lean();
    if (!enrollment) {
      throw new ForbiddenError("Only enrolled students can attend this test");
    }

    // Explicitly exclude correctOptionIndex (also select:false on schema)
    const questions = await Question.find({ test: test._id })
      .select("_id prompt options")
      .sort({ createdAt: 1 })
      .lean();

    if (questions.length === 0) {
      throw new BadRequestError("This test has no questions yet");
    }

    let attempt = await TestAttempt.findOne({
      test: test._id,
      student: req.user.id,
    }).lean();

    if (attempt && attempt.status === "submitted") {
      throw new ConflictError("You have already submitted this test");
    }

    if (
      attempt &&
      attempt.status === "in_progress" &&
      Date.now() > new Date(attempt.expiresAt).getTime() + TIMER_GRACE_MS
    ) {
      const finalizedExpired = await TestAttempt.findOneAndUpdate(
        { _id: attempt._id, status: "in_progress" },
        {
          $set: {
            status: "submitted",
            submittedAt: attempt.expiresAt,
            answers: [],
            testTitleSnapshot: test.title,
            courseTitleSnapshot: test.course?.title || "Course",
            score: 0,
            totalQuestions: questions.length,
            percentage: 0,
          },
        },
        { new: true },
      ).lean();

      if (finalizedExpired) {
        const totalActiveTests = await Test.countDocuments({
          course: courseId,
          isActive: true,
          deletedAt: null,
        });
        const updatedEnrollment = await Enrollment.findOneAndUpdate(
          { student: req.user.id, course: courseId },
          { $addToSet: { completedTests: test._id } },
          { new: true },
        ).lean();
        if (updatedEnrollment) {
          const completedCount = updatedEnrollment.completedTests.length;
          const denominator = Math.max(totalActiveTests, completedCount);
          const progressPercent =
            denominator > 0
              ? Math.min(100, Math.round((completedCount / denominator) * 100))
              : 0;
          await Enrollment.updateOne(
            { _id: updatedEnrollment._id },
            { $set: { progressPercent } },
          );
        }
        return res.status(200).json({
          ok: true,
          expiredFinalized: true,
          result: {
            attemptId: finalizedExpired._id.toString(),
            testId: test._id.toString(),
            score: 0,
            totalQuestions: questions.length,
            percentage: 0,
            submittedAt: finalizedExpired.submittedAt,
          },
        });
      }
      throw new ConflictError("You have already submitted this test");
    }

    if (!attempt) {
      const startedAt = new Date();
      const expiresAt = new Date(startedAt.getTime() + test.durationMinutes * 60_000);
      attempt = await TestAttempt.create({
        test: test._id,
        course: courseId,
        student: req.user.id,
        status: "in_progress",
        startedAt,
        expiresAt,
        totalQuestions: questions.length,
      });
    }

    res.status(200).json({
      ok: true,
      attempt: {
        id: attempt._id.toString(),
        status: attempt.status,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
      },
      test: serializeTest(test, { questionCount: questions.length }),
      questions: questions.map(serializeQuestionPublic),
    });
  } catch (err) {
    next(err);
  }
}

export async function submitTest(req, res, next) {
  try {
    const test = await Test.findById(req.params.id)
      .populate("course", "title status deletedAt")
      .lean();
    if (!test) {
      throw new NotFoundError("Test not found");
    }
    if (
      test.deletedAt ||
      !test.isActive ||
      test.course?.deletedAt ||
      test.course?.status !== "active"
    ) {
      throw new BadRequestError("This test is currently inactive");
    }

    const courseId = test.course?._id || test.course;
    const enrollment = await Enrollment.findOne({
      student: req.user.id,
      course: courseId,
    }).lean();
    if (!enrollment) {
      throw new ForbiddenError("Only enrolled students can submit this test");
    }

    const existingAttempt = await TestAttempt.findOne({
      test: test._id,
      student: req.user.id,
    }).lean();
    if (!existingAttempt) {
      throw new BadRequestError("Start the test before submitting answers");
    }
    if (existingAttempt.status === "submitted") {
      throw new ConflictError("You have already submitted this test");
    }

    const now = Date.now();
    const deadlineMs = new Date(existingAttempt.expiresAt).getTime() + TIMER_GRACE_MS;
    if (now > deadlineMs) {
      throw new BadRequestError("Test duration has expired");
    }

    // Load answer keys strictly on the backend for grading
    const questions = await Question.find({ test: test._id })
      .select("+correctOptionIndex")
      .sort({ createdAt: 1 })
      .lean();

    if (questions.length === 0) {
      throw new BadRequestError("This test has no questions to grade");
    }

    const submittedMap = new Map();
    for (const ans of req.body.answers) {
      submittedMap.set(ans.questionId, ans.selectedOptionIndex);
    }

    let score = 0;
    const gradedAnswers = [];
    const questionSnapshots = [];
    for (const q of questions) {
      const qId = q._id.toString();
      questionSnapshots.push({
        questionId: q._id,
        prompt: q.prompt,
        options: q.options,
        correctOptionIndex: q.correctOptionIndex,
      });
      const selected = submittedMap.get(qId);
      if (selected !== undefined) {
        if (selected < 0 || selected >= q.options.length) {
          throw new BadRequestError("Selected answer option is out of bounds");
        }
        const isCorrect = selected === q.correctOptionIndex;
        if (isCorrect) score += 1;
        gradedAnswers.push({
          question: q._id,
          selectedOptionIndex: selected,
          isCorrect,
          promptSnapshot: q.prompt,
          optionsSnapshot: q.options,
          correctOptionIndexSnapshot: q.correctOptionIndex,
        });
      }
    }

    const totalQuestions = questions.length;
    const percentage = Math.round((score / totalQuestions) * 100);

    // Atomic conditional update ensures concurrent submissions cannot both succeed
    const finalizedAttempt = await TestAttempt.findOneAndUpdate(
      {
        _id: existingAttempt._id,
        status: "in_progress",
      },
      {
        $set: {
          status: "submitted",
          submittedAt: new Date(now),
          answers: gradedAnswers,
          testTitleSnapshot: test.title,
          courseTitleSnapshot: test.course?.title || "Course",
          questionSnapshots,
          score,
          totalQuestions,
          percentage,
        },
      },
      { new: true },
    ).lean();

    if (!finalizedAttempt) {
      throw new ConflictError("You have already submitted this test");
    }

    // Record completed test on enrollment and recompute progress
    const totalActiveTests = await Test.countDocuments({
      course: courseId,
      isActive: true,
      deletedAt: null,
    });
    const updatedEnrollment = await Enrollment.findOneAndUpdate(
      { student: req.user.id, course: courseId },
      { $addToSet: { completedTests: test._id } },
      { new: true },
    ).lean();

    if (updatedEnrollment) {
      const completedCount = updatedEnrollment.completedTests.length;
      const denominator = Math.max(totalActiveTests, completedCount);
      const progressPercent =
        denominator > 0
          ? Math.min(100, Math.round((completedCount / denominator) * 100))
          : 0;
      await Enrollment.updateOne(
        { _id: updatedEnrollment._id },
        { $set: { progressPercent } },
      );
    }

    res.status(200).json({
      ok: true,
      result: {
        attemptId: finalizedAttempt._id.toString(),
        testId: test._id.toString(),
        score,
        totalQuestions,
        percentage,
        submittedAt: finalizedAttempt.submittedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyTestHistory(req, res, next) {
  try {
    const attempts = await TestAttempt.find({
      student: req.user.id,
      status: "submitted",
    })
      .populate("test", "title durationMinutes deletedAt")
      .populate("course", "title deletedAt")
      .sort({ submittedAt: -1 })
      .lean();

    res.status(200).json({
      ok: true,
      history: attempts.map((a) => ({
        attemptId: a._id.toString(),
        testId: a.test?._id?.toString() || a.test?.toString(),
        testTitle: a.testTitleSnapshot || a.test?.title || "Archived Test",
        courseId: a.course?._id?.toString() || a.course?.toString(),
        courseTitle: a.courseTitleSnapshot || a.course?.title || "Archived Course",
        archived: Boolean(a.test?.deletedAt || a.course?.deletedAt),
        score: a.score,
        totalQuestions: a.totalQuestions,
        percentage: a.percentage,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function getAttemptReview(req, res, next) {
  try {
    const attempt = await TestAttempt.findById(req.params.attemptId)
      .populate("test", "title durationMinutes deletedAt")
      .populate("course", "title deletedAt")
      .lean();

    if (!attempt) {
      throw new NotFoundError("Test attempt not found");
    }

    if (
      req.user.role !== "admin" &&
      attempt.student.toString() !== req.user.id
    ) {
      throw new ForbiddenError("You can only view your own test results");
    }

    // Never expose correct answers while an attempt is still in progress
    if (attempt.status !== "submitted") {
      throw new ForbiddenError("Correct answers are only available after submitting the test");
    }

    const answerByQ = new Map(
      (attempt.answers || []).map((ans) => [ans.question.toString(), ans]),
    );

    let reviewQuestions;
    if (attempt.questionSnapshots?.length > 0) {
      reviewQuestions = attempt.questionSnapshots.map((snap) => {
        const picked = answerByQ.get(snap.questionId.toString());
        return {
          id: snap.questionId.toString(),
          prompt: snap.prompt,
          options: snap.options,
          selectedOptionIndex:
            picked !== undefined ? picked.selectedOptionIndex : null,
          correctOptionIndex: snap.correctOptionIndex,
          isCorrect: picked ? picked.isCorrect : false,
        };
      });
    } else {
      const questions = await Question.find({
        test: attempt.test?._id || attempt.test,
      })
        .select("+correctOptionIndex")
        .sort({ createdAt: 1 })
        .lean();

      reviewQuestions = questions.map((q) => {
        const picked = answerByQ.get(q._id.toString());
        return {
          id: q._id.toString(),
          prompt: q.prompt,
          options: q.options,
          selectedOptionIndex:
            picked !== undefined ? picked.selectedOptionIndex : null,
          correctOptionIndex: q.correctOptionIndex,
          isCorrect: picked ? picked.isCorrect : false,
        };
      });
    }

    res.status(200).json({
      ok: true,
      review: {
        attemptId: attempt._id.toString(),
        testTitle: attempt.testTitleSnapshot || attempt.test?.title || "Archived Test",
        courseTitle:
          attempt.courseTitleSnapshot || attempt.course?.title || "Archived Course",
        archived: Boolean(attempt.test?.deletedAt || attempt.course?.deletedAt),
        score: attempt.score,
        totalQuestions: attempt.totalQuestions,
        percentage: attempt.percentage,
        submittedAt: attempt.submittedAt,
        questions: reviewQuestions,
      },
    });
  } catch (err) {
    next(err);
  }
}
