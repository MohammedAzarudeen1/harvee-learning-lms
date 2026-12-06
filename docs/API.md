# API & Database Documentation — Harvee E-Learning Platform

**Base URL:** `http://localhost:5000/api`  
**Authentication:** Browser clients authenticate via an `HttpOnly`, `SameSite=Lax` (`Secure` in production) session cookie (`elearning_session`) with `credentials: "include"`. API/CLI clients may also pass `Authorization: Bearer <token>`.

---

## 1. Database Models (MongoDB / Mongoose)

| Collection | Key Fields | Indexes & Constraints |
| :--- | :--- | :--- |
| `User` | `name`, `email`, `passwordHash` (`select: false`), `role` (`admin` \| `student`) | `email` unique; `{ role: 1, createdAt: -1 }` |
| `Course` | `title`, `description`, `thumbnail` (HTTP/HTTPS URL or `/images/...` path), `status` (`active` \| `disabled`), `deletedAt`, `createdBy` | `{ deletedAt: 1, status: 1, createdAt: -1 }` |
| `Enrollment` | `student`, `course`, `completedTests[]`, `progressPercent`, `enrolledAt` | Unique `{ student: 1, course: 1 }` |
| `Test` | `course`, `title`, `description`, `durationMinutes`, `isActive`, `deletedAt`, `createdBy` | `{ deletedAt: 1, course: 1, isActive: 1, createdAt: -1 }` |
| `Question` | `test`, `prompt`, `options[]` (2–6), `correctOptionIndex` (`select: false`) | `{ test: 1, createdAt: 1 }` |
| `TestAttempt` | `test`, `course`, `student`, `status` (`in_progress` \| `submitted`), `startedAt`, `expiresAt`, `submittedAt`, `answers[]`, `score`, `totalQuestions`, `percentage`, `testTitleSnapshot`, `courseTitleSnapshot`, `questionSnapshots[]` | Unique `{ test: 1, student: 1 }` |

---

## 2. Health & Authentication Endpoints

| Method & Path | Access | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | Server & MongoDB Atlas connection status | `200` |
| `POST /api/auth/register` | Public | Register a new `student` account, set `HttpOnly` cookie (rejects `role` field) | `201`, `400`, `409` |
| `POST /api/auth/login` | Public | Authenticate with `email` + `password` and set `HttpOnly` cookie | `200`, `400`, `401` |
| `POST /api/auth/logout` | Public | Clear the `elearning_session` `HttpOnly` cookie | `200` |
| `GET /api/auth/me` | Authenticated | Return current authenticated user profile | `200`, `401` |

### Example: `POST /api/auth/login`
```json
{
  "email": "student@harveedesigns.demo",
  "password": "Student@12345"
}
```
Response (`200 OK`):
```json
{
  "ok": true,
  "token": "<jwt>",
  "user": {
    "id": "...",
    "name": "Demo Student",
    "email": "student@harveedesigns.demo",
    "role": "student"
  }
}
```

---

## 3. Course Management & Enrollment Endpoints

| Method & Path | Access | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/courses` | Authenticated | Admin sees all courses (supports `?status=active\|disabled`); Student sees `active` courses with `isEnrolled` | `200`, `401` |
| `GET /api/courses/enrolled` | Student | List student's enrolled courses with computed `progressPercent` | `200`, `401`, `403` |
| `GET /api/courses/:id` | Authenticated | View course details (Students cannot access un-enrolled disabled courses) | `200`, `400`, `404` |
| `POST /api/courses` | Admin | Create a new course (`title`, `description`, optional `thumbnail`, `status`) | `201`, `400`, `403` |
| `PUT /api/courses/:id` | Admin | Update course fields | `200`, `400`, `403`, `404` |
| `PATCH /api/courses/:id/status` | Admin | Enable (`active`) or disable (`disabled`) a course | `200`, `400`, `403`, `404` |
| `DELETE /api/courses/:id` | Admin | Hybrid delete: archives course (`deletedAt`, `status: "disabled"`) + tests if enrollments/attempts exist so student records stay intact; hard-deletes unused drafts | `200`, `400`, `403`, `404` |
| `GET /api/courses/:id/students` | Admin | List enrolled students and progress % for a course | `200`, `400`, `403`, `404` |
| `POST /api/courses/:id/enroll` | Student | Enroll in an `active` course (rejects duplicates and disabled courses) | `201`, `400`, `403`, `404`, `409` |

---

## 4. Online Test Module Endpoints

| Method & Path | Access | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/tests` | Authenticated | Admin lists all tests (supports `?courseId=<id>`); Student lists active tests for enrolled active courses | `200`, `400`, `401` |
| `GET /api/tests/history` | Student | List submitted test attempts and scores | `200`, `401`, `403` |
| `GET /api/tests/attempts/:attemptId` | Owner / Admin | View post-submission question review (blocked with `403` if `in_progress`) | `200`, `400`, `403`, `404` |
| `GET /api/tests/:id` | Authenticated | Admin gets test + questions + `correctOptionIndex`; Student gets metadata only | `200`, `400`, `403`, `404` |
| `POST /api/tests` | Admin | Create a test linked to a `courseId` with `durationMinutes` | `201`, `400`, `403`, `404` |
| `PUT /api/tests/:id` | Admin | Update test metadata/duration/status | `200`, `400`, `403`, `404` |
| `PATCH /api/tests/:id/status` | Admin | Activate or deactivate a test (`isActive`) | `200`, `400`, `403`, `404` |
| `DELETE /api/tests/:id` | Admin | Hybrid delete: archives test (`deletedAt`, `isActive: false`) if student attempts exist so history/review stay intact; hard-deletes unused drafts | `200`, `400`, `403`, `404` |
| `POST /api/tests/:id/questions` | Admin | Add MCQ (`prompt`, `options` 2–6, `correctOptionIndex`) | `201`, `400`, `403`, `404` |
| `DELETE /api/tests/:id/questions/:questionId` | Admin | Remove a question from a test | `200`, `400`, `403`, `404` |
| `POST /api/tests/:id/start` | Student (Enrolled) | Start or resume attempt (`startedAt`, `expiresAt`); returns questions **without** `correctOptionIndex` | `200`, `400`, `403`, `404`, `409` |
| `POST /api/tests/:id/submit` | Student (Enrolled) | Submit answers; enforces server timer (+5s grace), single-submit lock, and backend scoring | `200`, `400`, `403`, `404`, `409` |

---

## 5. Admin Dashboard Endpoint

| Method & Path | Access | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/admin/dashboard` | Admin | Returns `totalStudents`, `totalCourses`, `totalTests`, `totalAttempts`, `recentEnrollments`, `recentSubmissions` | `200`, `401`, `403` |
