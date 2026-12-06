# Test Cases & Execution Results

## 1. Automated Unit / HTTP Test Suite (`npm --prefix backend test`)

- **Tooling:** Node.js built-in test runner (`node --test tests/*.test.js`) with mocked Mongoose model calls for offline repeatability.
- **Last Run Result:** **24 / 24 passed** (`0` failed, `0` skipped, `4` suites).

| Module | Test Case | Expected Result | Status |
| :--- | :--- | :--- | :--- |
| **Authentication** | Register new student with valid name, email, password | `201 Created`, bcrypt password hash stored, JWT returned, `role: "student"` | Passed |
| **Authentication** | Reject duplicate email registration | `409 Conflict` | Passed |
| **Authentication** | Login with valid credentials vs. wrong password | `200 OK` + `HttpOnly; SameSite=Lax` cookie on valid login; `401 Unauthorized` on invalid password | Passed |
| **Authentication** | Cookie auth on `/api/auth/me` and cookie clear on `POST /api/auth/logout` | `200 OK` with `Cookie` header; `Set-Cookie` cleared on logout | Passed |
| **Authentication** | Reject self-registration payload containing `"role": "admin"` | `400 Bad Request` (strict schema rejects mass assignment) | Passed |
| **Authorization** | Student attempts Admin course CRUD, toggle status, enrolled students | `403 Forbidden` | Passed |
| **Authorization** | Student attempts Admin test creation, add question, or `/api/admin/dashboard` | `403 Forbidden` | Passed |
| **Authorization** | `requireRole("admin")` unit check | `403` for student, passes for admin | Passed |
| **Course Management** | Admin creates, updates, toggles status, views enrolled students, deletes unused course | `201`/`200` + hard cleanup when zero enrollments/attempts exist | Passed |
| **Course Management** | Admin deletes course with active enrollments/attempts (Hybrid Soft-Delete) | `200 OK`, sets `deletedAt` + `status: "disabled"`, preserves student enrollments/attempts | Passed |
| **Enrollment** | Student enrolls in active course | `201 Created` | Passed |
| **Enrollment** | Prevent enrolling in disabled course or duplicate enrollment | `400 Bad Request` (disabled) and `409 Conflict` (duplicate) | Passed |
| **Enrollment** | Student views enrolled courses with calculated progress % | `200 OK` with `progressPercent` | Passed |
| **Test Management** | Admin creates test linked to course and adds MCQ questions | `201 Created` | Passed |
| **Test Management** | Unenrolled student attempts to start test | `403 Forbidden` | Passed |
| **Test Submission** | `POST /api/tests/:id/start` hides `correctOptionIndex` | `200 OK`, `correctOptionIndex === undefined` | Passed |
| **Test Submission** | Backend calculates score (`1/2 = 50%`) and updates enrollment progress | `200 OK` with graded score | Passed |
| **Test Submission** | Prevent duplicate test submission and expired submission | `409 Conflict` (duplicate) and `400 Bad Request` (expired) | Passed |
| **Test Management** | Admin deletes test that already has student attempts (Hybrid Soft-Delete) | `200 OK`, archives test (`deletedAt`, `isActive: false`) and preserves attempt history | Passed |
| **Security** | Block unauthenticated access and tampered/expired JWTs | `401 Unauthorized` | Passed |
| **Security** | Block viewing answers on in-progress or another student's attempt | `403 Forbidden` | Passed |
| **Error Handling** | Malformed JSON body and invalid MongoDB ObjectId parameters | `400 Bad Request` | Passed |
| **Error Handling** | Unknown route or missing course record | `404 Not Found` | Passed |
| **Error Handling** | Unexpected internal error masks stack trace | `500 Internal server error` (`stack` omitted) | Passed |

---

## 2. Live MongoDB Atlas End-to-End Smoke Test (`npm --prefix backend run test:e2e`)

- **Tooling:** [e2e-smoke.js](file:///c:/Accesment/backend/src/scripts/e2e-smoke.js) against live Express + MongoDB Atlas (`elearning` database).
- **Last Run Result:** **Passed (`exit code 0`)** — all 7 live checks succeeded and temporary test data was cleaned up automatically:
  1. `GET /api/health` confirmed `databaseStatus: "connected"`.
  2. Seeded Admin and Student logins succeeded.
  3. Admin created a course, test, and 2 MCQs in MongoDB Atlas.
  4. Unenrolled test start returned `403`; enrollment succeeded (`201`); duplicate enrollment returned `409`.
  5. Test start hid `correctOptionIndex`; backend graded submission (`2/2`, `100%`); second submit returned `409`; post-submission review returned `correctOptionIndex`.
  6. `GET /api/admin/dashboard` returned live counts (`totalStudents: 1`, `totalCourses: 3`, `totalTests: 2`, `totalAttempts: 1` during temporary test).
  7. Deleted temporary test course and verified cascade cleanup.

---

## 3. Frontend Production Build (`npm --prefix frontend run build`)

- **Last Run Result:** **Passed (`exit code 0`)** — `vite build` transformed `62` modules into code-split production bundles in `837ms`.
- **Live Browser Verification (Chrome DevTools):** Verified live across `http://localhost:5173` on both desktop (`1280×800`) and mobile (`390×844`), confirming cookie session login/reload/logout, Admin Courses search/filter/clear `X`, redesigned Admin Tests Master-Detail workspace, Student Bento `"Up next"` card, and 10/10 manual assessment verification steps.

---

## 4. Linting & Frontend UI Tests (`npm run lint` & `npm --prefix frontend test`)

- **Backend ESLint (`npm --prefix backend run lint`):** Passed (`0` errors, `0` warnings).
- **Frontend ESLint (`npm --prefix frontend run lint`):** Passed (`0` errors, `0` warnings, incl. `react-hooks` rules).
- **Frontend Vitest + React Testing Library (`npm --prefix frontend test`):** **3 / 3 tests passed** (`src/__tests__/AppUi.test.jsx`):
  - Shows validation errors on empty Login submission
  - Fills demo student credentials on `"Use"` button click
  - Validates matching passwords on Student registration
