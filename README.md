# Harvee Learning — E-Learning Platform (MERN Stack)

## Project Overview
Harvee Learning is a full-stack E-learning platform module built for the **Harvee Designs Full Stack Developer Practical Technical Assessment**. It supports **Admin** and **Student** roles with `HttpOnly` cookie / JWT authentication, course management, student enrollment and progress tracking, timed online multiple-choice tests with secure backend grading, and an Admin analytics dashboard.

* **Live Deployment (Vercel):** https://harvee-learning-lms.vercel.app
* **GitHub Repository:** https://github.com/MohammedAzarudeen1/harvee-learning-lms

---

## Technology Stack
* **Frontend:** React 19, Vite 6, React Router DOM 7, ES6+ JavaScript, CSS3 (responsive layout)
* **Backend:** Node.js (v20+), Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `zod`, `helmet`, `cors`
* **Database:** MongoDB Atlas
* **Testing & API Docs:** Node.js built-in test runner (`node --test`), live MongoDB Atlas E2E smoke script, Postman Collection v2.1

---

## Prerequisites
* **Node.js** `>= 20.0.0` (verified with `v24.16.0`) and **npm**
* **MongoDB Atlas** cluster URI (or local MongoDB URI)
* **Git**

---

## Installation Instructions
```bash
# 1. Install backend dependencies
cd backend
npm install

# 2. Install frontend dependencies
cd ../frontend
npm install
```

---

## Environment Variable Configuration

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and replace the placeholder values with your credentials (never commit `.env` to Git):

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/elearning?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret-key
JWT_EXPIRES_IN=1d
SEED_ADMIN_EMAIL=admin@harveedesigns.demo
SEED_ADMIN_PASSWORD=replace-with-admin-password
SEED_STUDENT_EMAIL=student@harveedesigns.demo
SEED_STUDENT_PASSWORD=replace-with-student-password
```

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Database Setup
1. Ensure your IP address is whitelisted in **MongoDB Atlas** (`Network Access`).
2. Run the idempotent seed script from `backend/` to sync unique indexes (`users.email`, `enrollments(student, course)`, `testattempts(test, student)`) and create demo accounts, sample courses, and a sample quiz:

```bash
cd backend
npm run seed
```

**Default Demo Accounts (created by `seed.js`):**
* **Admin:** `admin@harveedesigns.demo` / `Admin@12345`
* **Student:** `student@harveedesigns.demo` / `Student@12345`

---

## Backend Execution Commands
```bash
cd backend
npm run dev     # Development server with auto-reload (http://localhost:5000)
npm start       # Production server
npm run check   # Syntax check all core backend files
```

---

## Frontend Execution Commands
```bash
cd frontend
npm run dev     # Vite development server (http://localhost:5173)
npm run build   # Production bundle output to frontend/dist/
npm run preview # Preview production build locally
```

---

## API Endpoint Details
Full request/response documentation is available in [docs/API.md](docs/API.md), and a ready-to-import Postman collection is in [docs/postman_collection.json](docs/postman_collection.json).

* **Health & Auth:** `GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
* **Courses & Enrollment:** `GET /api/courses`, `GET /api/courses/enrolled`, `GET /api/courses/:id`, `POST /api/courses`, `PUT /api/courses/:id`, `PATCH /api/courses/:id/status`, `DELETE /api/courses/:id`, `GET /api/courses/:id/students`, `POST /api/courses/:id/enroll`
* **Online Tests:** `GET /api/tests`, `GET /api/tests/history`, `GET /api/tests/attempts/:attemptId`, `GET /api/tests/:id`, `POST /api/tests`, `PUT /api/tests/:id`, `PATCH /api/tests/:id/status`, `DELETE /api/tests/:id`, `POST /api/tests/:id/questions`, `DELETE /api/tests/:id/questions/:questionId`, `POST /api/tests/:id/start`, `POST /api/tests/:id/submit`
* **Admin Dashboard:** `GET /api/admin/dashboard`

---

## Testing Instructions
Run the offline unit/HTTP test suite (24 tests across 4 suites covering all 8 assessment modules) and the live MongoDB Atlas E2E smoke test:

```bash
# Offline backend test suite & ESLint
cd backend
npm test
npm run lint

# Live end-to-end API smoke test against MongoDB Atlas (cleans up its temporary test data)
npm run test:e2e

# Frontend UI tests, ESLint, and production build check
cd ../frontend
npm test
npm run lint
npm run build
```

See [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) for the complete test matrix and execution outputs, and [docs/AI_PROMPTS.md](docs/AI_PROMPTS.md) for AI workflow documentation.
