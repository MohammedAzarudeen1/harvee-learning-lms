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
const COURSE_ID = "507f1f77bcf86cd799439010";

function makeToken(userId, role) {
  return jwt.sign({ sub: userId, role }, env.jwtSecret, { expiresIn: "1h" });
}

function mockAuthUser(role) {
  const id = role === "admin" ? ADMIN_ID : STUDENT_ID;
  mock.method(User, "findById", () => ({
    select: async () => ({
      _id: id,
      name: role === "admin" ? "Admin User" : "Student User",
      email: `${role}@example.com`,
      role,
    }),
  }));
  return makeToken(id, role);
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

describe("Step 4: Course Management & Enrollment APIs", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("blocks students from creating, editing, toggling, deleting courses, or viewing enrolled students (403)", async () => {
    const studentToken = mockAuthUser("student");
    const srv = await startTestServer();
    try {
      const headers = {
        Authorization: `Bearer ${studentToken}`,
        "Content-Type": "application/json",
      };

      const createRes = await fetch(`${srv.baseUrl}/api/courses`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "Unauthorized Course",
          description: "Students must not be able to create courses.",
        }),
      });
      assert.equal(createRes.status, 403);

      const updateRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ title: "Updated Title" }),
      });
      assert.equal(updateRes.status, 403);

      const statusRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}/status`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ status: "disabled" }),
      });
      assert.equal(statusRes.status, 403);

      const deleteRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}`, {
        method: "DELETE",
        headers,
      });
      assert.equal(deleteRes.status, 403);

      const studentsRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}/students`, {
        headers,
      });
      assert.equal(studentsRes.status, 403);
    } finally {
      await srv.close();
    }
  });

  it("allows admin to create, update, toggle status, view enrolled students, and delete a course", async () => {
    const adminToken = mockAuthUser("admin");

    mock.method(Course, "create", async (doc) => ({
      _id: COURSE_ID,
      ...doc,
      thumbnail: doc.thumbnail || "https://placehold.co/640x360",
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    mock.method(Course, "findOneAndUpdate", (_filter, update) => ({
      lean: async () => ({
        _id: COURSE_ID,
        title: update.$set.title || "Node.js Basics",
        description: "Learn Node.js and Express fundamentals.",
        thumbnail: "/images/course-mern.jpg",
        status: update.$set.status || "active",
        createdBy: ADMIN_ID,
      }),
    }));

    mock.method(Course, "findById", () => ({
      select: () => ({
        lean: async () => ({
          _id: COURSE_ID,
          title: "Node.js Basics",
          status: "active",
        }),
      }),
    }));
    mock.method(Test, "countDocuments", async () => 2);
    mock.method(Enrollment, "find", () => ({
      populate: () => ({
        sort: () => ({
          lean: async () => [
            {
              _id: "507f1f77bcf86cd799439099",
              student: {
                _id: STUDENT_ID,
                name: "Alice Student",
                email: "alice@example.com",
              },
              enrolledAt: new Date(),
              completedTests: ["507f1f77bcf86cd799439051"],
            },
          ],
        }),
      }),
    }));

    mock.method(Course, "findOne", () => ({
      lean: async () => ({ _id: COURSE_ID }),
    }));
    mock.method(Enrollment, "countDocuments", async () => 0);
    mock.method(TestAttempt, "countDocuments", async () => 0);
    mock.method(Test, "find", () => ({
      select: () => ({ lean: async () => [{ _id: "507f1f77bcf86cd799439051" }] }),
    }));
    let deletedCourse = false;
    let deletedQuestions = false;
    mock.method(Course, "deleteOne", async () => {
      deletedCourse = true;
    });
    mock.method(Question, "deleteMany", async () => {
      deletedQuestions = true;
    });
    mock.method(Test, "deleteMany", async () => {});

    const srv = await startTestServer();
    try {
      const headers = {
        Authorization: `Bearer ${adminToken}`,
        "Content-Type": "application/json",
      };

      const createRes = await fetch(`${srv.baseUrl}/api/courses`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "Node.js Basics",
          description: "Learn Node.js and Express fundamentals.",
        }),
      });
      const created = await createRes.json();
      assert.equal(createRes.status, 201);
      assert.equal(created.course.title, "Node.js Basics");

      const statusRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}/status`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ status: "disabled" }),
      });
      const toggled = await statusRes.json();
      assert.equal(statusRes.status, 200);
      assert.equal(toggled.course.status, "disabled");

      const studentsRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}/students`, {
        headers,
      });
      const studentsData = await studentsRes.json();
      assert.equal(studentsRes.status, 200);
      assert.equal(studentsData.students.length, 1);
      assert.equal(studentsData.students[0].progressPercent, 50);

      const deleteRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}`, {
        method: "DELETE",
        headers,
      });
      const deletedBody = await deleteRes.json();
      assert.equal(deleteRes.status, 200);
      assert.equal(deletedBody.archived, false);
      assert.equal(deletedCourse, true);
      assert.equal(deletedQuestions, true);
    } finally {
      await srv.close();
    }
  });

  it("archives course instead of wiping enrollments/attempts when students are enrolled", async () => {
    const adminToken = mockAuthUser("admin");

    mock.method(Course, "findOne", () => ({
      lean: async () => ({ _id: COURSE_ID, title: "Enrolled Course" }),
    }));
    mock.method(Enrollment, "countDocuments", async () => 2);
    mock.method(TestAttempt, "countDocuments", async () => 1);
    let archivedCourse = false;
    let archivedTests = false;
    let wipedEnrollments = false;
    mock.method(Course, "updateOne", async (_filter, update) => {
      archivedCourse = Boolean(update.$set.deletedAt) && update.$set.status === "disabled";
    });
    mock.method(Test, "updateMany", async (_filter, update) => {
      archivedTests = Boolean(update.$set.deletedAt) && update.$set.isActive === false;
    });
    mock.method(Enrollment, "deleteMany", async () => {
      wipedEnrollments = true;
    });

    const srv = await startTestServer();
    try {
      const res = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      assert.equal(res.status, 200);
      assert.equal(data.archived, true);
      assert.equal(archivedCourse, true);
      assert.equal(archivedTests, true);
      assert.equal(wipedEnrollments, false);
    } finally {
      await srv.close();
    }
  });

  it("allows student to enroll in active course, rejects disabled course (400) and duplicates (409)", async () => {
    const studentToken = mockAuthUser("student");

    const srv = await startTestServer();
    try {
      const headers = { Authorization: `Bearer ${studentToken}` };

      // 1. Disabled course rejected with 400
      mock.method(Course, "findById", () => ({
        lean: async () => ({ _id: COURSE_ID, status: "disabled" }),
      }));
      const disabledRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}/enroll`, {
        method: "POST",
        headers,
      });
      assert.equal(disabledRes.status, 400);

      // 2. Duplicate enrollment rejected with 409
      mock.restoreAll();
      mockAuthUser("student");
      mock.method(Course, "findById", () => ({
        lean: async () => ({ _id: COURSE_ID, status: "active" }),
      }));
      mock.method(Enrollment, "findOne", () => ({
        lean: async () => ({ _id: "existing-enroll" }),
      }));
      const dupRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}/enroll`, {
        method: "POST",
        headers,
      });
      assert.equal(dupRes.status, 409);

      // 3. New enrollment succeeds with 201
      mock.restoreAll();
      mockAuthUser("student");
      mock.method(Course, "findById", () => ({
        lean: async () => ({ _id: COURSE_ID, status: "active" }),
      }));
      mock.method(Enrollment, "findOne", () => ({
        lean: async () => null,
      }));
      mock.method(Enrollment, "create", async (doc) => ({
        _id: "507f1f77bcf86cd799439088",
        ...doc,
        enrolledAt: new Date(),
      }));
      const okRes = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}/enroll`, {
        method: "POST",
        headers,
      });
      const okData = await okRes.json();
      assert.equal(okRes.status, 201);
      assert.equal(okData.enrollment.courseId, COURSE_ID);
    } finally {
      await srv.close();
    }
  });

  it("lists student enrolled courses with computed progress percentage", async () => {
    const studentToken = mockAuthUser("student");

    mock.method(Enrollment, "find", () => ({
      populate: () => ({
        sort: () => ({
          lean: async () => [
            {
              _id: "507f1f77bcf86cd799439077",
              enrolledAt: new Date(),
              completedTests: ["test-1"],
              course: {
                _id: COURSE_ID,
                title: "MERN Stack Fundamentals",
                description: "Learn MERN end-to-end.",
                thumbnail: "https://placehold.co/640x360",
                status: "active",
                createdBy: ADMIN_ID,
              },
            },
          ],
        }),
      }),
    }));
    mock.method(Test, "aggregate", async () => [{ _id: COURSE_ID, count: 2 }]);

    const srv = await startTestServer();
    try {
      const res = await fetch(`${srv.baseUrl}/api/courses/enrolled`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      const data = await res.json();
      assert.equal(res.status, 200);
      assert.equal(data.enrollments.length, 1);
      assert.equal(data.enrollments[0].completedTestsCount, 1);
      assert.equal(data.enrollments[0].totalActiveTests, 2);
      assert.equal(data.enrollments[0].progressPercent, 50);
    } finally {
      await srv.close();
    }
  });
});
