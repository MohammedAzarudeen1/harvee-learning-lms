import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { Course, User } from "../src/models/index.js";

const ADMIN_ID = "507f1f77bcf86cd799439001";
const COURSE_ID = "507f1f77bcf86cd799439010";

function mockAuthUser(role = "admin") {
  mock.method(User, "findById", () => ({
    select: async () => ({
      _id: ADMIN_ID,
      name: "Admin User",
      email: "admin@example.com",
      role,
    }),
  }));
  return jwt.sign({ sub: ADMIN_ID, role }, env.jwtSecret, { expiresIn: "1h" });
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

describe("Step 8: Security & Centralized Error Handling", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("blocks unauthenticated access to protected endpoints (401)", async () => {
    const srv = await startTestServer();
    try {
      const [coursesRes, testsRes, adminRes] = await Promise.all([
        fetch(`${srv.baseUrl}/api/courses`),
        fetch(`${srv.baseUrl}/api/tests`),
        fetch(`${srv.baseUrl}/api/admin/dashboard`),
      ]);
      assert.equal(coursesRes.status, 401);
      assert.equal(testsRes.status, 401);
      assert.equal(adminRes.status, 401);
    } finally {
      await srv.close();
    }
  });

  it("rejects tampered and expired JWT tokens (401)", async () => {
    const expiredToken = jwt.sign(
      { sub: ADMIN_ID, role: "admin" },
      env.jwtSecret,
      { expiresIn: -10 },
    );

    const srv = await startTestServer();
    try {
      const tamperedRes = await fetch(`${srv.baseUrl}/api/auth/me`, {
        headers: { Authorization: "Bearer invalid.jwt.token" },
      });
      assert.equal(tamperedRes.status, 401);

      const expiredRes = await fetch(`${srv.baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${expiredToken}` },
      });
      assert.equal(expiredRes.status, 401);
    } finally {
      await srv.close();
    }
  });

  it("returns 400 on malformed JSON and invalid ObjectId parameters", async () => {
    const token = mockAuthUser("admin");
    const srv = await startTestServer();
    try {
      const badJsonRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad-json",
      });
      const badJsonData = await badJsonRes.json();
      assert.equal(badJsonRes.status, 400);
      assert.equal(badJsonData.ok, false);

      const badIdRes = await fetch(`${srv.baseUrl}/api/courses/not-an-object-id`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(badIdRes.status, 400);

      const badTestIdRes = await fetch(`${srv.baseUrl}/api/tests/bad-id`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(badTestIdRes.status, 400);
    } finally {
      await srv.close();
    }
  });

  it("returns 404 for unknown routes and missing course records", async () => {
    const token = mockAuthUser("admin");
    mock.method(Course, "findById", () => ({ lean: async () => null }));

    const srv = await startTestServer();
    try {
      const notFoundRoute = await fetch(`${srv.baseUrl}/api/does-not-exist`);
      assert.equal(notFoundRoute.status, 404);

      const missingCourse = await fetch(`${srv.baseUrl}/api/courses/${COURSE_ID}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(missingCourse.status, 404);
    } finally {
      await srv.close();
    }
  });

  it("masks unexpected internal errors as 500 without leaking stack traces", async () => {
    const token = mockAuthUser("admin");
    mock.method(Course, "find", () => {
      throw new Error("Simulated sensitive DB connection failure");
    });

    const srv = await startTestServer();
    try {
      const res = await fetch(`${srv.baseUrl}/api/courses`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      assert.equal(res.status, 500);
      assert.equal(data.ok, false);
      assert.equal(data.message, "Internal server error");
      assert.equal(data.stack, undefined);
    } finally {
      await srv.close();
    }
  });
});
