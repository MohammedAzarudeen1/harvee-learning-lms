import mongoose from "mongoose";
import { Course, Enrollment, Question, Test, TestAttempt } from "../models/index.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../utils/errors.js";

function computeProgressPercent(completedCount, totalActiveTests) {
  if (!totalActiveTests || totalActiveTests <= 0) return 0;
  return Math.min(100, Math.round((completedCount / totalActiveTests) * 100));
}

function serializeCourse(course, extras = {}) {
  return {
    id: course._id.toString(),
    title: course.title,
    description: course.description,
    thumbnail: course.thumbnail,
    status: course.status,
    archived: Boolean(course.deletedAt),
    createdBy: course.createdBy?.toString?.() || course.createdBy,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
    ...extras,
  };
}

export async function listCourses(req, res, next) {
  try {
    const isAdmin = req.user.role === "admin";
    const filter = isAdmin
      ? req.query.status === "active" || req.query.status === "disabled"
        ? { deletedAt: null, status: req.query.status }
        : { deletedAt: null }
      : { deletedAt: null, status: "active" };

    const courses = await Course.find(filter).sort({ createdAt: -1 }).lean();
    const courseIds = courses.map((c) => c._id);

    const [testCounts, enrollmentDocs] = await Promise.all([
      courseIds.length > 0
        ? Test.aggregate([
            { $match: { course: { $in: courseIds }, isActive: true, deletedAt: null } },
            { $group: { _id: "$course", count: { $sum: 1 } } },
          ])
        : [],
      courseIds.length > 0
        ? isAdmin
          ? Enrollment.aggregate([
              { $match: { course: { $in: courseIds } } },
              { $group: { _id: "$course", count: { $sum: 1 } } },
            ])
          : Enrollment.find({
              student: req.user.id,
              course: mongoose.trusted({ $in: courseIds }),
            })
              .select("course completedTests")
              .lean()
        : [],
    ]);

    const testCountMap = new Map(testCounts.map((t) => [t._id.toString(), t.count]));

    let adminEnrollCountMap = null;
    let studentEnrollMap = null;
    if (isAdmin) {
      adminEnrollCountMap = new Map(
        enrollmentDocs.map((e) => [e._id.toString(), e.count]),
      );
    } else {
      studentEnrollMap = new Map(
        enrollmentDocs.map((e) => [e.course.toString(), e]),
      );
    }

    const items = courses.map((course) => {
      const id = course._id.toString();
      const activeTestCount = testCountMap.get(id) || 0;
      if (isAdmin) {
        return serializeCourse(course, {
          activeTestCount,
          enrolledCount: adminEnrollCountMap.get(id) || 0,
        });
      }
      const enrollment = studentEnrollMap.get(id);
      const completedCount = enrollment?.completedTests?.length || 0;
      return serializeCourse(course, {
        activeTestCount,
        isEnrolled: Boolean(enrollment),
        progressPercent: enrollment
          ? computeProgressPercent(completedCount, activeTestCount)
          : 0,
      });
    });

    res.status(200).json({ ok: true, courses: items });
  } catch (err) {
    next(err);
  }
}

export async function getCourseById(req, res, next) {
  try {
    const course = await Course.findById(req.params.id).lean();
    if (!course) {
      throw new NotFoundError("Course not found");
    }

    const isAdmin = req.user.role === "admin";
    const [activeTestCount, enrollment] = await Promise.all([
      Test.countDocuments({ course: course._id, isActive: true, deletedAt: null }),
      isAdmin
        ? null
        : Enrollment.findOne({ student: req.user.id, course: course._id }).lean(),
    ]);

    if (isAdmin && course.deletedAt) {
      throw new NotFoundError("Course not found");
    }
    if (!isAdmin && (course.deletedAt || course.status !== "active") && !enrollment) {
      throw new NotFoundError("Course not found");
    }

    const extras = { activeTestCount };
    if (!isAdmin) {
      const completedCount = enrollment?.completedTests?.length || 0;
      extras.isEnrolled = Boolean(enrollment);
      extras.progressPercent = enrollment
        ? computeProgressPercent(
            completedCount,
            Math.max(activeTestCount, completedCount),
          )
        : 0;
    } else {
      extras.enrolledCount = await Enrollment.countDocuments({ course: course._id });
    }

    res.status(200).json({
      ok: true,
      course: serializeCourse(course, extras),
    });
  } catch (err) {
    next(err);
  }
}

export async function createCourse(req, res, next) {
  try {
    const { title, description, thumbnail, status } = req.body;
    const course = await Course.create({
      title,
      description,
      ...(thumbnail ? { thumbnail } : {}),
      status: status || "active",
      createdBy: req.user.id,
    });

    res.status(201).json({
      ok: true,
      course: serializeCourse(course),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCourse(req, res, next) {
  try {
    const updates = { ...req.body };
    if (updates.thumbnail === "") {
      delete updates.thumbnail;
    }

    const course = await Course.findOneAndUpdate(
      { _id: req.params.id, deletedAt: null },
      { $set: updates },
      { new: true, runValidators: true },
    ).lean();

    if (!course) {
      throw new NotFoundError("Course not found");
    }

    res.status(200).json({
      ok: true,
      course: serializeCourse(course),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCourseStatus(req, res, next) {
  try {
    const course = await Course.findOneAndUpdate(
      { _id: req.params.id, deletedAt: null },
      { $set: { status: req.body.status } },
      { new: true, runValidators: true },
    ).lean();

    if (!course) {
      throw new NotFoundError("Course not found");
    }

    res.status(200).json({
      ok: true,
      course: serializeCourse(course),
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteCourse(req, res, next) {
  try {
    const course = await Course.findOne({
      _id: req.params.id,
      deletedAt: null,
    }).lean();
    if (!course) {
      throw new NotFoundError("Course not found");
    }

    const [enrollmentCount, attemptCount] = await Promise.all([
      Enrollment.countDocuments({ course: course._id }),
      TestAttempt.countDocuments({ course: course._id }),
    ]);

    // Preserve student enrollments, scores, and test history when learner data exists
    if (enrollmentCount > 0 || attemptCount > 0) {
      const archivedAt = new Date();
      await Promise.all([
        Course.updateOne(
          { _id: course._id },
          { $set: { deletedAt: archivedAt, status: "disabled" } },
        ),
        Test.updateMany(
          { course: course._id, deletedAt: null },
          { $set: { deletedAt: archivedAt, isActive: false } },
        ),
      ]);

      res.status(200).json({
        ok: true,
        archived: true,
        message: "Course archived to preserve enrolled student history",
      });
      return;
    }

    // Hard delete unused draft courses that have zero enrollments and zero attempts
    const tests = await Test.find({ course: course._id }).select("_id").lean();
    const testIds = tests.map((t) => t._id);

    await Promise.all([
      Course.deleteOne({ _id: course._id }),
      testIds.length > 0
        ? Question.deleteMany({ test: mongoose.trusted({ $in: testIds }) })
        : Promise.resolve(),
      Test.deleteMany({ course: course._id }),
    ]);

    res.status(200).json({
      ok: true,
      archived: false,
      message: "Course deleted successfully",
    });
  } catch (err) {
    next(err);
  }
}

export async function getEnrolledStudents(req, res, next) {
  try {
    const course = await Course.findById(req.params.id).select("_id title status").lean();
    if (!course) {
      throw new NotFoundError("Course not found");
    }

    const [activeTestCount, enrollments] = await Promise.all([
      Test.countDocuments({ course: course._id, isActive: true }),
      Enrollment.find({ course: course._id })
        .populate("student", "name email")
        .sort({ enrolledAt: -1 })
        .lean(),
    ]);

    const students = enrollments
      .filter((e) => e.student)
      .map((e) => {
        const completedTestsCount = e.completedTests?.length || 0;
        return {
          enrollmentId: e._id.toString(),
          studentId: e.student._id.toString(),
          name: e.student.name,
          email: e.student.email,
          enrolledAt: e.enrolledAt,
          completedTestsCount,
          totalActiveTests: activeTestCount,
          progressPercent: computeProgressPercent(completedTestsCount, activeTestCount),
        };
      });

    res.status(200).json({
      ok: true,
      course: {
        id: course._id.toString(),
        title: course.title,
        status: course.status,
      },
      students,
    });
  } catch (err) {
    next(err);
  }
}

export async function enrollInCourse(req, res, next) {
  try {
    const course = await Course.findById(req.params.id).lean();
    if (!course || course.deletedAt) {
      throw new NotFoundError("Course not found");
    }
    if (course.status !== "active") {
      throw new BadRequestError("This course is currently disabled and cannot be enrolled in");
    }

    const existing = await Enrollment.findOne({
      student: req.user.id,
      course: course._id,
    }).lean();
    if (existing) {
      throw new ConflictError("You are already enrolled in this course");
    }

    const enrollment = await Enrollment.create({
      student: req.user.id,
      course: course._id,
      progressPercent: 0,
    });

    res.status(201).json({
      ok: true,
      enrollment: {
        id: enrollment._id.toString(),
        courseId: course._id.toString(),
        studentId: req.user.id,
        enrolledAt: enrollment.enrolledAt,
        progressPercent: 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyEnrolledCourses(req, res, next) {
  try {
    const enrollments = await Enrollment.find({ student: req.user.id })
      .populate("course")
      .sort({ enrolledAt: -1 })
      .lean();

    const courseIds = enrollments
      .filter((e) => e.course)
      .map((e) => e.course._id);

    const testCounts =
      courseIds.length > 0
        ? await Test.aggregate([
            { $match: { course: { $in: courseIds }, isActive: true, deletedAt: null } },
            { $group: { _id: "$course", count: { $sum: 1 } } },
          ])
        : [];

    const testCountMap = new Map(testCounts.map((t) => [t._id.toString(), t.count]));

    const enrolledCourses = enrollments
      .filter((e) => e.course)
      .map((e) => {
        const cId = e.course._id.toString();
        const totalActiveTests = testCountMap.get(cId) || 0;
        const completedTestsCount = e.completedTests?.length || 0;
        const effectiveTotal = Math.max(totalActiveTests, completedTestsCount);
        return {
          enrollmentId: e._id.toString(),
          enrolledAt: e.enrolledAt,
          completedTestsCount,
          totalActiveTests: effectiveTotal,
          progressPercent: computeProgressPercent(completedTestsCount, effectiveTotal),
          course: serializeCourse(e.course),
        };
      });

    res.status(200).json({
      ok: true,
      enrollments: enrolledCourses,
    });
  } catch (err) {
    next(err);
  }
}
