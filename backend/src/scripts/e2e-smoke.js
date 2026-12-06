import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { Course } from "../models/Course.js";
import { Enrollment } from "../models/Enrollment.js";
import { Question } from "../models/Question.js";
import { Test } from "../models/Test.js";
import { TestAttempt } from "../models/TestAttempt.js";

async function runLiveSmoke() {
  await connectDatabase();
  const app = createApp();
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  let createdCourseId = null;
  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/health`);
    const health = await healthRes.json();
    assert.equal(healthRes.status, 200);
    assert.equal(health.databaseStatus, "connected");
    console.log("1. Health check connected to Atlas:", health.databaseStatus);

    // 2. Login as seeded Admin & Student
    const adminLogin = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: process.env.SEED_ADMIN_EMAIL || "admin@harveedesigns.demo",
        password: process.env.SEED_ADMIN_PASSWORD || "Admin@12345",
      }),
    });
    const adminData = await adminLogin.json();
    assert.equal(adminLogin.status, 200);
    const adminToken = adminData.token;

    const studentLogin = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: process.env.SEED_STUDENT_EMAIL || "student@harveedesigns.demo",
        password: process.env.SEED_STUDENT_PASSWORD || "Student@12345",
      }),
    });
    const studentData = await studentLogin.json();
    assert.equal(studentLogin.status, 200);
    const studentToken = studentData.token;
    console.log("2. Seeded Admin & Student login verified.");

    const adminHeaders = {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    };
    const studentHeaders = {
      Authorization: `Bearer ${studentToken}`,
      "Content-Type": "application/json",
    };

    // 3. Admin creates temporary course + test + 2 MCQs
    const courseRes = await fetch(`${baseUrl}/courses`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        title: "E2E Smoke Course",
        description: "Temporary course created for live MongoDB Atlas E2E verification.",
        status: "active",
      }),
    });
    const courseJson = await courseRes.json();
    assert.equal(courseRes.status, 201);
    createdCourseId = courseJson.course.id;

    const testRes = await fetch(`${baseUrl}/tests`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        courseId: createdCourseId,
        title: "E2E Smoke Quiz",
        durationMinutes: 10,
        isActive: true,
      }),
    });
    const testJson = await testRes.json();
    assert.equal(testRes.status, 201);
    const testId = testJson.test.id;

    const q1Res = await fetch(`${baseUrl}/tests/${testId}/questions`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        prompt: "2 + 2 = ?",
        options: ["3", "4", "5"],
        correctOptionIndex: 1,
      }),
    });
    const q1Json = await q1Res.json();
    assert.equal(q1Res.status, 201);

    const q2Res = await fetch(`${baseUrl}/tests/${testId}/questions`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        prompt: "HTTP 403 means?",
        options: ["Forbidden", "Created"],
        correctOptionIndex: 0,
      }),
    });
    const q2Json = await q2Res.json();
    assert.equal(q2Res.status, 201);
    console.log("3. Admin created course, test, and 2 MCQs in Atlas.");

    // 4. Student blocked before enrolling -> then enrolls -> duplicate blocked (409)
    const preEnrollStart = await fetch(`${baseUrl}/tests/${testId}/start`, {
      method: "POST",
      headers: studentHeaders,
    });
    assert.equal(preEnrollStart.status, 403);

    const enrollRes = await fetch(`${baseUrl}/courses/${createdCourseId}/enroll`, {
      method: "POST",
      headers: studentHeaders,
    });
    assert.equal(enrollRes.status, 201);

    const dupEnrollRes = await fetch(`${baseUrl}/courses/${createdCourseId}/enroll`, {
      method: "POST",
      headers: studentHeaders,
    });
    assert.equal(dupEnrollRes.status, 409);
    console.log("4. Enrollment, pre-enrollment test block, and duplicate guard verified.");

    // 5. Student starts test (no correctOptionIndex leaked) and submits (100% score)
    const startRes = await fetch(`${baseUrl}/tests/${testId}/start`, {
      method: "POST",
      headers: studentHeaders,
    });
    const startJson = await startRes.json();
    assert.equal(startRes.status, 200);
    assert.equal(startJson.questions.length, 2);
    assert.equal(startJson.questions[0].correctOptionIndex, undefined);

    const submitRes = await fetch(`${baseUrl}/tests/${testId}/submit`, {
      method: "POST",
      headers: studentHeaders,
      body: JSON.stringify({
        answers: [
          { questionId: q1Json.question.id, selectedOptionIndex: 1 },
          { questionId: q2Json.question.id, selectedOptionIndex: 0 },
        ],
      }),
    });
    const submitJson = await submitRes.json();
    assert.equal(submitRes.status, 200);
    assert.equal(submitJson.result.score, 2);
    assert.equal(submitJson.result.percentage, 100);

    const dupSubmitRes = await fetch(`${baseUrl}/tests/${testId}/submit`, {
      method: "POST",
      headers: studentHeaders,
      body: JSON.stringify({ answers: [] }),
    });
    assert.equal(dupSubmitRes.status, 409);

    const reviewRes = await fetch(
      `${baseUrl}/tests/attempts/${submitJson.result.attemptId}`,
      { headers: studentHeaders },
    );
    const reviewJson = await reviewRes.json();
    assert.equal(reviewRes.status, 200);
    assert.equal(reviewJson.review.questions[0].correctOptionIndex, 1);
    console.log("5. Test start, backend scoring, double-submit block, and review verified.");

    // 6. Admin dashboard stats
    const dashRes = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: adminHeaders,
    });
    const dashJson = await dashRes.json();
    assert.equal(dashRes.status, 200);
    assert.ok(dashJson.stats.totalAttempts >= 1);
    console.log("6. Admin dashboard stats verified:", dashJson.stats);
  } finally {
    if (createdCourseId) {
      const adminLogin = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: process.env.SEED_ADMIN_EMAIL || "admin@harveedesigns.demo",
          password: process.env.SEED_ADMIN_PASSWORD || "Admin@12345",
        }),
      });
      const adminData = await adminLogin.json();
      const delRes = await fetch(`${baseUrl}/courses/${createdCourseId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminData.token}` },
      });
      const delJson = await delRes.json();
      assert.equal(delRes.status, 200);
      assert.equal(delJson.archived, true);

      // Remove synthetic E2E documents completely from Atlas after verifying hybrid archive behavior
      const syntheticTests = await Test.find({ course: createdCourseId }).select("_id").lean();
      const syntheticTestIds = syntheticTests.map((t) => t._id);
      await Promise.all([
        TestAttempt.deleteMany({ course: createdCourseId }),
        Enrollment.deleteMany({ course: createdCourseId }),
        Question.deleteMany({ test: mongoose.trusted({ $in: syntheticTestIds }) }),
        Test.deleteMany({ course: createdCourseId }),
        Course.deleteOne({ _id: createdCourseId }),
      ]);
      console.log("7. Verified course archive API and purged temporary E2E records from Atlas.");
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
  }
}

runLiveSmoke().catch((err) => {
  console.error("Live E2E smoke failed:", err);
  process.exitCode = 1;
});
