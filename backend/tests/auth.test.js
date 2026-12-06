import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { requireRole } from "../src/middleware/auth.js";
import { User } from "../src/models/User.js";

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

describe("Step 3: Authentication & RBAC", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("rejects self-registration payloads containing role (mass assignment protection)", async () => {
    const srv = await startTestServer();
    try {
      const res = await fetch(`${srv.baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test User",
          email: "test@example.com",
          password: "Password123",
          role: "admin",
        }),
      });
      const data = await res.json();
      assert.equal(res.status, 400);
      assert.equal(data.ok, false);
    } finally {
      await srv.close();
    }
  });

  it("registers a new student with hashed password and returns a JWT", async () => {
    mock.method(User, "findOne", async () => null);
    let savedDoc = null;
    mock.method(User, "create", async (doc) => {
      savedDoc = doc;
      return {
        _id: "507f1f77bcf86cd799439011",
        name: doc.name,
        email: doc.email,
        role: doc.role,
      };
    });

    const srv = await startTestServer();
    try {
      const res = await fetch(`${srv.baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Alice Student",
          email: "alice@example.com",
          password: "Password123",
        }),
      });
      const data = await res.json();
      assert.equal(res.status, 201);
      assert.equal(data.ok, true);
      assert.equal(data.user.role, "student");
      assert.equal(data.user.passwordHash, undefined);
      assert.ok(data.token);
      assert.ok(savedDoc.passwordHash.startsWith("$2"));
      assert.notEqual(savedDoc.passwordHash, "Password123");
    } finally {
      await srv.close();
    }
  });

  it("rejects duplicate email registration with 409", async () => {
    mock.method(User, "findOne", async () => ({ _id: "existing" }));

    const srv = await startTestServer();
    try {
      const res = await fetch(`${srv.baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Alice",
          email: "alice@example.com",
          password: "Password123",
        }),
      });
      assert.equal(res.status, 409);
    } finally {
      await srv.close();
    }
  });

  it("logs in with valid credentials and rejects invalid password with 401", async () => {
    const hash = await bcrypt.hash("CorrectPass123", 10);
    mock.method(User, "findOne", () => ({
      select: async () => ({
        _id: "507f1f77bcf86cd799439012",
        name: "Alice",
        email: "alice@example.com",
        role: "student",
        passwordHash: hash,
      }),
    }));

    const srv = await startTestServer();
    try {
      const badRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "alice@example.com",
          password: "WrongPassword",
        }),
      });
      assert.equal(badRes.status, 401);

      const goodRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "alice@example.com",
          password: "CorrectPass123",
        }),
      });
      const goodData = await goodRes.json();
      assert.equal(goodRes.status, 200);
      assert.ok(goodData.token);

      const setCookie = goodRes.headers.get("set-cookie") || "";
      assert.match(setCookie, /elearning_session=/);
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /SameSite=Lax/i);
    } finally {
      await srv.close();
    }
  });

  it("authenticates GET /api/auth/me via HttpOnly cookie and clears it on POST /api/auth/logout", async () => {
    const hash = await bcrypt.hash("CorrectPass123", 10);
    mock.method(User, "findOne", () => ({
      select: async () => ({
        _id: "507f1f77bcf86cd799439013",
        name: "Cookie Student",
        email: "cookie@example.com",
        role: "student",
        passwordHash: hash,
      }),
    }));
    mock.method(User, "findById", () => ({
      select: async () => ({
        _id: "507f1f77bcf86cd799439013",
        name: "Cookie Student",
        email: "cookie@example.com",
        role: "student",
      }),
    }));

    const srv = await startTestServer();
    try {
      const loginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "cookie@example.com",
          password: "CorrectPass123",
        }),
      });
      const rawCookie = (loginRes.headers.get("set-cookie") || "").split(";")[0];
      assert.ok(rawCookie.startsWith("elearning_session="));

      const meRes = await fetch(`${srv.baseUrl}/api/auth/me`, {
        headers: { Cookie: rawCookie },
      });
      const meData = await meRes.json();
      assert.equal(meRes.status, 200);
      assert.equal(meData.user.email, "cookie@example.com");

      const logoutRes = await fetch(`${srv.baseUrl}/api/auth/logout`, {
        method: "POST",
      });
      assert.equal(logoutRes.status, 200);
      const cleared = logoutRes.headers.get("set-cookie") || "";
      assert.match(cleared, /elearning_session=;/);
    } finally {
      await srv.close();
    }
  });

  it("authenticates GET /api/auth/me with valid Bearer token and rejects missing token", async () => {
    mock.method(User, "findById", () => ({
      select: async () => ({
        _id: "507f1f77bcf86cd799439013",
        name: "Demo Student",
        email: "student@example.com",
        role: "student",
      }),
    }));

    const token = jwt.sign(
      { sub: "507f1f77bcf86cd799439013", role: "student" },
      env.jwtSecret,
      { expiresIn: "1h" },
    );

    const srv = await startTestServer();
    try {
      const unauthRes = await fetch(`${srv.baseUrl}/api/auth/me`);
      assert.equal(unauthRes.status, 401);

      const okRes = await fetch(`${srv.baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const okData = await okRes.json();
      assert.equal(okRes.status, 200);
      assert.equal(okData.user.role, "student");
    } finally {
      await srv.close();
    }
  });

  it("requireRole returns 403 Forbidden for wrong role and passes for allowed role", () => {
    const middleware = requireRole("admin");

    let capturedErr = null;
    middleware({ user: { id: "1", role: "student" } }, {}, (err) => {
      capturedErr = err;
    });
    assert.equal(capturedErr?.statusCode, 403);

    let allowedErr = "not-called";
    middleware({ user: { id: "2", role: "admin" } }, {}, (err) => {
      allowedErr = err;
    });
    assert.equal(allowedErr, undefined);
  });
});
