import {
  Course,
  Enrollment,
  Test,
  TestAttempt,
  User,
} from "../models/index.js";

export async function getAdminDashboard(_req, res, next) {
  try {
    const [
      totalStudents,
      totalCourses,
      totalTests,
      totalAttempts,
      recentEnrollments,
      recentSubmissions,
    ] = await Promise.all([
      User.countDocuments({ role: "student" }),
      Course.countDocuments({ deletedAt: null }),
      Test.countDocuments({ deletedAt: null }),
      TestAttempt.countDocuments({ status: "submitted" }),
      Enrollment.find()
        .populate("student", "name email")
        .populate("course", "title")
        .sort({ enrolledAt: -1 })
        .limit(6)
        .lean(),
      TestAttempt.find({ status: "submitted" })
        .populate("student", "name email")
        .populate("test", "title")
        .populate("course", "title")
        .sort({ submittedAt: -1 })
        .limit(6)
        .lean(),
    ]);

    res.status(200).json({
      ok: true,
      stats: {
        totalStudents,
        totalCourses,
        totalTests,
        totalAttempts,
      },
      recentEnrollments: recentEnrollments.map((e) => ({
        id: e._id.toString(),
        studentName: e.student?.name || "Student",
        studentEmail: e.student?.email || "",
        courseTitle: e.course?.title || "Archived Course",
        enrolledAt: e.enrolledAt,
      })),
      recentSubmissions: recentSubmissions.map((s) => ({
        id: s._id.toString(),
        studentName: s.student?.name || "Student",
        studentEmail: s.student?.email || "",
        testTitle: s.testTitleSnapshot || s.test?.title || "Archived Test",
        courseTitle: s.courseTitleSnapshot || s.course?.title || "Archived Course",
        score: s.score,
        totalQuestions: s.totalQuestions,
        percentage: s.percentage,
        submittedAt: s.submittedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}
