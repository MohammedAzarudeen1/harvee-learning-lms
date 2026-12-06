# AI Prompt & Engineering Documentation

* **AI Tool:** Google Antigravity IDE (Model: Gemini 4 Hydrogen)
* **Project:** Harvee Designs – E-Learning Platform (MERN Stack)
* **Supporting Skills Used:** `nodejs-backend-patterns`, `mongodb-connection`, `mongodb-query-optimizer`, `vercel-react-best-practices`, `javascript-testing-patterns`, `webapp-testing`, and `ui-taste`

---

## 1. Finalized Architecture Decisions (Q1–Q6)

| Question | Decision | Rationale |
| :--- | :--- | :--- |
| Q1 (Database) | MongoDB Atlas | User-selected cloud MongoDB instance; URI stored in `backend/.env` only. |
| Q2 (Test Timer) | Server-side `startedAt` + `duration` + 5s grace buffer | Prevents bypassing client countdowns (OWASP API4/API6). |
| Q3 (Course–Test & Progress) | Each test belongs to one `courseId`; progress = `(completed tests / total active tests) * 100` | Backend-computed completion ratio stored on enrollment record. |
| Q4 (Registration & Roles) | Public signup assigns `Student` only; Admin account is seeded | Prevents role-injection / mass assignment (OWASP API3:2023). |
| Q5 (Course Thumbnail) | Validated `http://` or `https://` image URL string with fallback | Avoids raw file upload attack surface in a 48h assessment (OWASP File Upload Cheat Sheet). |
| Q6 (Post-Test Review) | Hide correct answers until submit; show score + per-question review after final submission | Matches single-attempt flow while keeping pre-submit keys hidden (Moodle review model). |

---

## 2. Prompt History Across Development Phases

### Initial Planning & Implementation Prompts
* **Requirement Audit & Planning Prompt:** *"Execute Phase 1 (evaluate plugin suitability), Phase 2 (line-by-line audit of the assessment file from line 1 to end), and Phase 3 (ordered step-by-step plan with verification checks)."*
* **Step 1–2 Backend & Schema Prompt:** *"Initialize Git, Express backend + React/Vite frontend skeletons, `.env` / `.env.example` templates, reusable MongoDB Atlas connection pool, Mongoose schemas with duplicate-prevention unique indexes, and an idempotent seed script."*
* **Step 3–5 Backend API Prompt:** *"Implement JWT auth + RBAC middleware, Course CRUD + Enrollment APIs, and the Online Test Module with server-side grading, single-submission enforcement, answer-key hiding, and Admin Dashboard stats."*
* **Step 6–7 Frontend UI Prompt:** *"Design straight-on UI targets (`ui-taste`), build React Router auth/protected routes, Admin Dashboard/Courses/Tests pages, and Student Dashboard/Course Detail/Timed Test Player/History Review pages."*

### Follow-Up Prompts (Improvements & Decisions)
* *"Research Questions 2–6 on the web using official OWASP, MongoDB, and LMS documentation to lock in production-safe defaults for timers, progress tracking, signup roles, thumbnails, and quiz review."*
* *"Use the provided MongoDB Atlas URI safely in `backend/.env` with a dedicated `/elearning` database name so it stays isolated from other projects."*

### Debugging Prompts & Fixes
* *"Run `npm test` and `npm run test:e2e` against the live Atlas cluster, verify Express route order, and ensure sandboxed vs. network commands fail safely without exposing secrets."*

### Testing Prompts
* *"Cover all 8 assessment testing modules (Authentication, Authorization, Course Management, Enrollment, Test Management, Test Submission, Security, Error Handling) with automated `node --test` suites plus a live MongoDB Atlas E2E smoke test and Postman collection."*

### Documentation Prompt
* *"Generate complete `README.md` (with all 10 required sections), `docs/API.md`, `docs/TEST_RESULTS.md`, and finalize `docs/AI_PROMPTS.md`."*

---

## 3. Examples of Issues Identified in AI / Template Code & How They Were Fixed

1. **Wrong HTTP Status Code in Auth Skill Template (`401` vs. `403`):**
   * *Issue found:* The `nodejs-backend-patterns` reference example returned `UnauthorizedError` (`401`) inside `authorize(...)` when an authenticated user lacked the required role, and checked `req.user?.roles?.includes(...)` instead of a single `role`.
   * *Fix applied:* Updated `requireRole(...allowedRoles)` in [auth.js](file:///c:/Accesment/backend/src/middleware/auth.js) to return `ForbiddenError` (`403`) for wrong-role access and `401` only for missing/invalid tokens.
2. **Self-Registration Privilege Escalation (Mass Assignment):**
   * *Issue found:* Accepting `req.body` directly on signup would allow an attacker to send `"role": "admin"`.
   * *Fix applied:* Enforced `.strict()` on `registerSchema` in [authValidators.js](file:///c:/Accesment/backend/src/validators/authValidators.js) (rejects unknown fields with `400`) and hardcoded `role: "student"` in [authController.js](file:///c:/Accesment/backend/src/controllers/authController.js).
3. **Express Route Shadowing (`/:id` vs. `/enrolled` and `/history`):**
   * *Issue found:* Defining `GET /api/courses/:id` before `GET /api/courses/enrolled` (or `GET /api/tests/:id` before `GET /api/tests/history`) causes Express to treat `"enrolled"` or `"history"` as a `:id` parameter and fail ObjectId validation.
   * *Fix applied:* Registered static routes (`/enrolled`, `/history`, `/attempts/:attemptId`) *before* dynamic `/:id` routes in [courseRoutes.js](file:///c:/Accesment/backend/src/routes/courseRoutes.js) and [testRoutes.js](file:///c:/Accesment/backend/src/routes/testRoutes.js).
4. **Preventing Double-Submission Race Conditions & Answer Key Leakage:**
   * *Issue found:* Checking `attempt.status !== "submitted"` and then updating in two separate queries leaves a race window if a client sends two concurrent `POST /submit` requests; returning raw `Question` documents could expose `correctOptionIndex`.
   * *Fix applied:* Marked `correctOptionIndex` as `select: false` in [Question.js](file:///c:/Accesment/backend/src/models/Question.js) and used an atomic `TestAttempt.findOneAndUpdate({ _id, status: "in_progress" }, ...)` inside [testController.js](file:///c:/Accesment/backend/src/controllers/testController.js) backed by a unique `{ test: 1, student: 1 }` index.

## Post-Audit Fixes Log
- **Audit Fixes Applied:**
  - Auto-finalized expired `in_progress` attempts in `startTest` and handled expired-attempt fallback in `TestPlayerPage.jsx` so students never get stuck on a `400` loop.
  - Added `"Edit"` test button & form state (`PUT /api/tests/:id`) in `AdminTestsPage.jsx`.
  - Moved `<Suspense>` inside `AppLayout.jsx` around `<Outlet />` so the top navigation bar stays mounted during lazy route transitions.
  - Enabled `mongoose.set("sanitizeFilter", true)` in `db.js` and added `express-rate-limit` (`authLimiter`) on `/api/auth/login` and `/api/auth/register`.
  - Added ESLint (`npm run lint`) to both `backend/` and `frontend/`, plus Vitest + React Testing Library UI tests in `frontend/src/__tests__/AppUi.test.jsx`.

## Option 1 UI Redesign Log
- **Direction Selected:** Calm Structural SaaS + Bento Grid (`#fafaf9` warm alabaster canvas, `#ffffff` elevated cards with `1px solid #e7e5e4` hairlines, `#2563eb` Cobalt Blue accent, `Plus Jakarta Sans` + `Inter` typography).
- **Files Updated:**
  - `frontend/index.html` (added Google Fonts and brand title)
  - `frontend/src/index.css` (full 2026 design system tokens, bento grids, shimmer skeletons, sticky translucent topbar, `:focus-visible` outlines, WCAG 2.2 AA contrast, responsive mobile breakpoints, `prefers-reduced-motion` support)
  - `frontend/src/components/Icons.jsx`, `Feedback.jsx`, `AppLayout.jsx` (added icon chips, user avatar initials, `SkeletonDashboard`, `SkeletonCards`, updated `EmptyState`)
  - `frontend/src/pages/LoginPage.jsx`, `RegisterPage.jsx` (modern 2-column `.auth-split` onboarding layout preserving all form labels and demo credentials)
  - `frontend/src/pages/admin/AdminDashboardPage.jsx`, `student/StudentDashboardPage.jsx`, `student/StudentCoursesPage.jsx`, `student/TestHistoryPage.jsx` (12-column Bento spotlight + KPI cards + shimmer skeletons)

## Final Auth Security, Gap Alignment & UI Polish Log
- **Auth Left Panel & Course Media:** Added shared [AuthSplitLayout.jsx](file:///c:/Accesment/frontend/src/components/AuthSplitLayout.jsx) and [AuthShowcaseVisual.jsx](file:///c:/Accesment/frontend/src/components/AuthShowcaseVisual.jsx) featuring bespoke sculpted wave artwork (`auth-wave-bg.jpg`) and 3D course cover illustrations (`course-mern.jpg`, `course-security.jpg`).
- **Missing Backend-to-Frontend Integrations:**
  - Added `/admin/attempts/:attemptId` submission review route & `"Review"` action in [AdminDashboardPage.jsx](file:///c:/Accesment/frontend/src/pages/admin/AdminDashboardPage.jsx) and [AttemptReviewPage.jsx](file:///c:/Accesment/frontend/src/pages/student/AttemptReviewPage.jsx).
  - Added Pre-Test Overview (`GET /api/tests/:id`), `localStorage` draft caching per `attemptId`, and unanswered submit guard in [TestPlayerPage.jsx](file:///c:/Accesment/frontend/src/pages/student/TestPlayerPage.jsx).
  - Wired `?status=` filtering, search, clickable `X` clear buttons, `enrolledAt` date column, `?courseId=` filtering, and Zod-matched validation across [AdminCoursesPage.jsx](file:///c:/Accesment/frontend/src/pages/admin/AdminCoursesPage.jsx), [AdminTestsPage.jsx](file:///c:/Accesment/frontend/src/pages/admin/AdminTestsPage.jsx), and [StudentCoursesPage.jsx](file:///c:/Accesment/frontend/src/pages/student/StudentCoursesPage.jsx).
- **Security & Layout Fixes:**
  - Migrated frontend auth sessions from `localStorage` to `HttpOnly; SameSite=Lax` cookies (`elearning_session`) + `POST /api/auth/logout` with `credentials: "include"` in [client.js](file:///c:/Accesment/frontend/src/api/client.js), [AuthContext.jsx](file:///c:/Accesment/frontend/src/context/AuthContext.jsx), [authController.js](file:///c:/Accesment/backend/src/controllers/authController.js), and [auth.js](file:///c:/Accesment/backend/src/middleware/auth.js).
  - Overhauled [AdminTestsPage.jsx](file:///c:/Accesment/frontend/src/pages/admin/AdminTestsPage.jsx) into a 2-tier Master-Detail studio and restored `.eyebrow-pill` + Bento sizing on [StudentDashboardPage.jsx](file:///c:/Accesment/frontend/src/pages/student/StudentDashboardPage.jsx).
- **Hybrid Soft-Delete & Attempt Snapshot Preservation:**
  - Added `deletedAt` archiving to [Course.js](file:///c:/Accesment/backend/src/models/Course.js) and [Test.js](file:///c:/Accesment/backend/src/models/Test.js), plus immutable title/question snapshots in [TestAttempt.js](file:///c:/Accesment/backend/src/models/TestAttempt.js) so deleting courses or tests with existing student enrollments/attempts archives them for admins/catalog while keeping enrolled student courses, progress, test history, and post-submission review intact across [courseController.js](file:///c:/Accesment/backend/src/controllers/courseController.js), [testController.js](file:///c:/Accesment/backend/src/controllers/testController.js), [adminController.js](file:///c:/Accesment/backend/src/controllers/adminController.js), [StudentDashboardPage.jsx](file:///c:/Accesment/frontend/src/pages/student/StudentDashboardPage.jsx), and [CourseDetailPage.jsx](file:///c:/Accesment/frontend/src/pages/student/CourseDetailPage.jsx).
