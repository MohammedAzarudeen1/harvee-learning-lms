import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import {
  Course,
  Enrollment,
  Question,
  Test,
  TestAttempt,
  User,
} from "../src/models/index.js";

const ADMIN_ID = "507f1f77bcf86cd799439001";
const STUDENT_ID = "507f1f77bcf86cd799439002";
const OTHER_STUDENT_ID = "507f1f77bcf86cd799439003";
const COURSE_ID = "507f1f77bcf86cd799439010";
const TEST_ID = "507f1f77bcf86cd799439020";
const Q1_ID = "507f1f77bcf86cd799439031";
const Q2_ID = "507f1f77bcf86cd799439032";
const ATTEMPT_ID = "507f1f77bcf86cd799439040";

function mockAuthUser(role, idOverride = null) {
  const id = idOverride || (role === "admin" ? ADMIN_ID : STUDENT_ID);
  mock.method(User, "findById", () => ({
    select: async () => ({
      _id: id,
      name: role === "admin" ? "Admin User" : "Student User",
      email: `${role}@example.com`,
      role,
    }),
  }));
  return jwt.sign({ sub: id, role }, env.jwtSecret, { expiresIn: "1h" });
}

async function startTestServer() {
  const app = createApp();
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe("Step 5: Online Test Module & Admin Dashboard APIs", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("blocks students from creating tests, adding questions, or accessing admin dashboard (403)", async () => {
    const studentToken = mockAuthUser("student");
    const srv = await startTestServer();
    try {
      const headers = {
        Authorization: `Bearer ${studentToken}`,
        "Content-Type": "application/json",
      };

      const createTestRes = await fetch(`${srv.baseUrl}/api/tests`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          courseId: COURSE_ID,
          title: "Student Hack Test",
          durationMinutes: 10,
        }),
      });
      assert.equal(createTestRes.status, 403);

      const addQRes = await fetch(`${srv.baseUrl}/api/tests/${TEST_ID}/questions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          prompt: "2+2?",
          options: ["3", "4"],
          correctOptionIndex: 1,
        }),
      });
      assert.equal(addQRes.status, 403);

      const dashRes = await fetch(`${srv.baseUrl}/api/admin/dashboard`, { headers });
      assert.equal(dashRes.status, 403);
    } finally {
      await srv.close();
    }
  });

  it("allows admin to create a test and add MCQ questions", async () => {
    const adminToken = mockAuthUser("admin");

    mock.method(Course, "findOne", () => ({
      select: () => ({
        lean: async () => ({ _id: COURSE_ID, title: "MERN Fundamentals" }),
      }),
    }));
    mock.method(Test, "create", async (doc) => ({
      _id: TEST_ID,
      ...doc,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    mock.method(Test, "findOne", () => ({
      select: () => ({
        lean: async () => ({ _id: TEST_ID }),
      }),
    }));
    mock.method(Question, "create", async (doc) => ({
      _id: Q1_ID,
      ...doc,
    }));

    const srv = await startTestServer();
    try {
      const headers = {
        Authorization: `Bearer ${adminToken}`,
        "Content-Type": "application/json",
      };

      const tRes = await fetch(`${srv.baseUrl}/api/tests`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          courseId: COURSE_ID,
          title: "Week 1 Assessment",
          durationMinutes: 20,
        }),
      });
      const tData = await tRes.json();
      assert.equal(tRes.status, 201);
      assert.equal(tData.test.durationMinutes, 20);

      const qRes = await fetch(`${srv.baseUrl}/api/tests/${TEST_ID}/questions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          prompt: "What does JWT stand for?",
          options: ["JSON Web Token", "Java Web Tool"],
          correctOptionIndex: 0,
        }),
      });
      const qData = await qRes.json();
      assert.equal(qRes.status, 201);
      assert.equal(qData.question.correctOptionIndex, 0);
    } finally {
      await srv.close();
    }
  });

  it("blocks unenrolled students from starting a test (403) and hides correctOptionIndex when enrolled", async () => {
    const studentToken = mockAuthUser("student");
    const srv = await startTestServer();
    try {
      const headers = { Authorization: `Bearer ${studentToken}` };

      // Unenrolled student -> 403
      mock.method(Test, "findById", () => ({
        populate: () => ({
          lean: async () => ({
            _id: TEST_ID,
            course: { _id: COURSE_ID, title: "MERN", status: "active" },
            title: "Quiz 1",
            durationMinutes: 15,
            isActive: true,
          }),
        }),
      }));
      mock.method(Enrollment, "findOne", () => ({ lean: async () => null }));

      const forbiddenRes = await fetch(`${srv.baseUrl}/api/tests/${TEST_ID}/start`, {
        method: "POST",
        headers,
      });
      assert.equal(forbiddenRes.status, 403);

      // Enrolled student -> 200 and no correctOptionIndex in questions
      mock.restoreAll();
      mockAuthUser("student");
      mock.method(Test, "findById", () => ({
        populate: () => ({
          lean: async () => ({
            _id: TEST_ID,
            course: { _id: COURSE_ID, title: "MERN", status: "active" },
            title: "Quiz 1",
            durationMinutes: 15,
            isActive: true,
          }),
        }),
      }));
      mock.method(Enrollment, "findOne", () => ({
        lean: async () => ({ _id: "enroll-1" }),
      }));
      mock.method(Question, "find", () => ({
        select: () => ({
          sort: () => ({
            lean: async () => [
              { _id: Q1_ID, prompt: "Q1?", options: ["A", "B"] },
              { _id: Q2_ID, prompt: "Q2?", options: ["C", "D"] },
            ],
          }),
        }),
      }));
      mock.method(TestAttempt, "findOne", () => ({ lean: async () => null }));
      mock.method(TestAttempt, "create", async (doc) => ({
        _id: ATTEMPT_ID,
        ...doc,
      }));

      const okRes = await fetch(`${srv.baseUrl}/api/tests/${TEST_ID}/start`, {
        method: "POST",
        headers,
      });
      const okData = await okRes.json();
      assert.equal(okRes.status, 200);
      assert.equal(okData.questions.length, 2);
      assert.equal(okData.questions[0].correctOptionIndex, undefined);
      assert.equal(okData.questions[1].correctOptionIndex, undefined);
    } finally {
      await srv.close();
    }
  });

  it("grades answers securely on backend, blocks duplicate submission (409), and blocks expired attempts (400)", async () => {
    const studentToken = mockAuthUser("student");
    const srv = await startTestServer();
    try {
      const headers = {
        Authorization: `Bearer ${studentToken}`,
        "Content-Type": "application/json",
      };

      const activeTest = {
        _id: TEST_ID,
        course: { _id: COURSE_ID, title: "MERN", status: "active" },
        title: "Quiz 1",
        durationMinutes: 15,
        isActive: true,
      };

      // 1. Valid submission -> backend calculates 1/2 = 50%
      mock.method(Test, "findById", () => ({
        populate: () => ({ lean: async () => activeTest }),
      }));
      mock.method(Enrollment, "findOne", () => ({
        lean: async () => ({ _id: "enroll-1" }),
      }));
      mock.method(TestAttempt, "findOne", () => ({
        lean: async () => ({
          _id: ATTEMPT_ID,
          status: "in_progress",
          expiresAt: new Date(Date.now() + 60_000),
        }),
      }));
      mock.method(Question, "find", () => ({
        select: () => ({
          sort: () => ({
            lean: async () => [
              { _id: Q1_ID, options: ["A", "B"], correctOptionIndex: 1 },
              { _id: Q2_ID, options: ["C", "D"], correctOptionIndex: 0 },
            ],
          }),
        }),
      }));
      mock.method(TestAttempt, "findOneAndUpdate", () => ({
        lean: async () => ({
          _id: ATTEMPT_ID,
          status: "submitted",
          submittedAt: new Date(),
        }),
      }));
      mock.method(Test, "countDocuments", async () => 2);
      mock.method(Enrollment, "findOneAndUpdate", () => ({
        lean: async () => ({ _id: "enroll-1", completedTests: [TEST_ID] }),
      }));
      let savedProgress = null;
      mock.method(Enrollment, "updateOne", async (_filter, update) => {
        savedProgress = update.$set.progressPercent;
      });

      const submitRes = await fetch(`${srv.baseUrl}/api/tests/${TEST_ID}/submit`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          answers: [
            { questionId: Q1_ID, selectedOptionIndex: 1 }, // correct
            { questionId: Q2_ID, selectedOptionIndex: 1 }, // wrong
          ],
        }),
      });
      const submitData = await submitRes.json();
      assert.equal(submitRes.status, 200);
      assert.equal(submitData.result.score, 1);
      assert.equal(submitData.result.totalQuestions, 2);
      assert.equal(submitData.result.percentage, 50);
      assert.equal(savedProgress, 50);

      // 2. Duplicate submission -> 409
      mock.restoreAll();
      mockAuthUser("student");
      mock.method(Test, "findById", () => ({
        populate: () => ({ lean: async () => activeTest }),
      }));
      mock.method(Enrollment, "findOne", () => ({
        lean: async () => ({ _id: "enroll-1" }),
      }));
      mock.method(TestAttempt, "findOne", () => ({
        lean: async () => ({
          _id: ATTEMPT_ID,
          status: "submitted",
          expiresAt: new Date(Date.now() + 60_000),
        }),
      }));

      const dupRes = await fetch(`${srv.baseUrl}/api/tests/${TEST_ID}/submit`, {
        method: "POST",
        headers,
        body: JSON.stringify({ answers: [] }),
      });
      assert.equal(dupRes.status, 409);

      // 3. Expired attempt -> 400
      mock.restoreAll();
      mockAuthUser("student");
      mock.method(Test, "findById", () => ({
        populate: () => ({ lean: async () => activeTest }),
      }));
      mock.method(Enrollment, "findOne", () => ({
        lean: async () => ({ _id: "enroll-1" }),
      }));
      mock.method(TestAttempt, "findOne", () => ({
        lean: async () => ({
          _id: ATTEMPT_ID,
          status: "in_progress",
          expiresAt: new Date(Date.now() - 20_000),
        }),
      }));

      const expiredRes = await fetch(`${srv.baseUrl}/api/tests/${TEST_ID}/submit`, {
        method: "POST",
        headers,
        body: JSON.stringify({ answers: [] }),
      });
      assert.equal(expiredRes.status, 400);

      // 4. Reopening an expired in-progress attempt via /start auto-finalizes it cleanly
      mock.restoreAll();
      mockAuthUser("student");
      mock.method(Test, "findById", () => ({
        populate: () => ({ lean: async () => activeTest }),
      }));
      mock.method(Enrollment, "findOne", () => ({
        lean: async () => ({ _id: "enroll-1" }),
      }));
      mock.method(Question, "find", () => ({
        select: () => ({
          sort: () => ({
            lean: async () => [
              { _id: Q1_ID, prompt: "Q1", options: ["A", "B"] },
              { _id: Q2_ID, prompt: "Q2", options: ["C", "D"] },
            ],
          }),
        }),
      }));
      mock.method(TestAttempt, "findOne", () => ({
        lean: async () => ({
          _id: ATTEMPT_ID,
          status: "in_progress",
          expiresAt: new Date(Date.now() - 20_000),
        }),
      }));
      mock.method(TestAttempt, "findOneAndUpdate", () => ({
        lean: async () => ({
          _id: ATTEMPT_ID,
          status: "submitted",
          submittedAt: new Date(),
        }),
      }));
      mock.method(Test, "countDocuments", async () => 1);
      mock.method(Enrollment, "findOneAndUpdate", () => ({
        lean: async () => ({ _id: "enroll-1", completedTests: [TEST_ID] }),
      }));
      mock.method(Enrollment, "updateOne", async () => {});

      const reopenRes = await fetch(`${srv.baseUrl}/api/tests/${TEST_ID}/start`, {
        method: "POST",
        headers,
      });
      const reopenData = await reopenRes.json();
      assert.equal(reopenRes.status, 200);
      assert.equal(reopenData.expiredFinalized, true);
      assert.equal(reopenData.result.score, 0);
      assert.equal(reopenData.result.totalQuestions, 2);
    } finally {
      await srv.close();
    }
  });

  it("prevents viewing answers on in-progress or another student's attempt (403)", async () => {
    const studentToken = mockAuthUser("student", STUDENT_ID);
    const srv = await startTestServer();
    try {
      const headers = { Authorization: `Bearer ${studentToken}` };

      mock.method(TestAttempt, "findById", () => ({
        populate: () => ({
          populate: () => ({
            lean: async () => ({
              _id: ATTEMPT_ID,
              student: OTHER_STUDENT_ID,
              status: "submitted",
            }),
          }),
        }),
      }));
      const otherRes = await fetch(`${srv.baseUrl}/api/tests/attempts/${ATTEMPT_ID}`, {
        headers,
      });
      assert.equal(otherRes.status, 403);

      mock.restoreAll();
      mockAuthUser("student", STUDENT_ID);
      mock.method(TestAttempt, "findById", () => ({
        populate: () => ({
          populate: () => ({
            lean: async () => ({
              _id: ATTEMPT_ID,
              student: STUDENT_ID,
              status: "in_progress",
            }),
          }),
        }),
      }));
      const inProgressRes = await fetch(`${srv.baseUrl}/api/tests/attempts/${ATTEMPT_ID}`, {
        headers,
      });
      assert.equal(inProgressRes.status, 403);
    } finally {
      await srv.close();
    }
  });

  it("returns admin dashboard counts and recent enrollments/submissions", async () => {
    const adminToken = mockAuthUser("admin");

    mock.method(User, "countDocuments", async () => 12);
    mock.method(Course, "countDocuments", async () => 4);
    mock.method(Test, "countDocuments", async () => 6);
    mock.method(TestAttempt, "countDocuments", async () => 18);
    mock.method(Enrollment, "find", () => ({
      populate: () => ({
        populate: () => ({
          sort: () => ({
            limit: () => ({
              lean: async () => [
                {
                  _id: "e1",
                  student: { name: "Alice", email: "alice@example.com" },
                  course: { title: "MERN Stack" },
                  enrolledAt: new Date(),
                },
              ],
            }),
          }),
        }),
      }),
    }));
    mock.method(TestAttempt, "find", () => ({
      populate: () => ({
        populate: () => ({
          populate: () => ({
            sort: () => ({
              limit: () => ({
                lean: async () => [
                  {
                    _id: "a1",
                    student: { name: "Alice", email: "alice@example.com" },
                    test: { title: "Quiz 1" },
                    course: { title: "MERN Stack" },
                    score: 3,
                    totalQuestions: 3,
                    percentage: 100,
                    submittedAt: new Date(),
                  },
                ],
              }),
            }),
          }),
        }),
      }),
    }));

    const srv = await startTestServer();
    try {
      const res = await fetch(`${srv.baseUrl}/api/admin/dashboard`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      assert.equal(res.status, 200);
      assert.equal(data.stats.totalStudents, 12);
      assert.equal(data.stats.totalCourses, 4);
      assert.equal(data.stats.totalTests, 6);
      assert.equal(data.stats.totalAttempts, 18);
      assert.equal(data.recentEnrollments.length, 1);
      assert.equal(data.recentSubmissions.length, 1);
    } finally {
      await srv.close();
    }
  });

  it("archives a test instead of deleting student attempts when attempts exist", async () => {
    const adminToken = mockAuthUser("admin");

    mock.method(Test, "findOne", () => ({
      lean: async () => ({ _id: TEST_ID, title: "Quiz 1" }),
    }));
    mock.method(TestAttempt, "countDocuments", async () => 3);
    let archivedTest = false;
    let wipedAttempts = false;
    mock.method(Test, "updateOne", async (_filter, update) => {
      archivedTest = Boolean(update.$set.deletedAt) && update.$set.isActive === false;
    });
    mock.method(TestAttempt, "deleteMany", async () => {
      wipedAttempts = true;
    });

    const srv = await startTestServer();
    try {
      const res = await fetch(`${srv.baseUrl}/api/tests/${TEST_ID}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      assert.equal(res.status, 200);
      assert.equal(data.archived, true);
      assert.equal(archivedTest, true);
      assert.equal(wipedAttempts, false);
    } finally {
      await srv.close();
    }
  });
});
