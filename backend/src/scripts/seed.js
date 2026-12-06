import bcrypt from "bcryptjs";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { Course, Enrollment, Question, Test, User } from "../models/index.js";

const SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || "admin@harveedesigns.demo";
const SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";
const SEED_STUDENT_EMAIL = process.env.SEED_STUDENT_EMAIL || "student@harveedesigns.demo";
const SEED_STUDENT_PASSWORD = process.env.SEED_STUDENT_PASSWORD || "Student@12345";

async function ensureUser({ name, email, password, role }) {
  const existing = await User.findOne({ email });
  if (existing) return existing;
  const passwordHash = await bcrypt.hash(password, 10);
  return User.create({ name, email, passwordHash, role });
}

async function seed() {
  await connectDatabase();

  // Sync schema indexes (unique email, unique enrollment, unique test attempt)
  await Promise.all([
    User.syncIndexes(),
    Course.syncIndexes(),
    Enrollment.syncIndexes(),
    Test.syncIndexes(),
    Question.syncIndexes(),
  ]);

  const admin = await ensureUser({
    name: "Platform Admin",
    email: SEED_ADMIN_EMAIL,
    password: SEED_ADMIN_PASSWORD,
    role: "admin",
  });

  const student = await ensureUser({
    name: "Demo Student",
    email: SEED_STUDENT_EMAIL,
    password: SEED_STUDENT_PASSWORD,
    role: "student",
  });

  let mernCourse = await Course.findOne({ title: "MERN Stack Fundamentals" });
  if (!mernCourse) {
    mernCourse = await Course.create({
      title: "MERN Stack Fundamentals",
      description:
        "Learn MongoDB schema design, Express REST APIs, React components, and JWT authentication.",
      thumbnail: "/images/course-mern.jpg",
      status: "active",
      createdBy: admin._id,
    });
  } else if (mernCourse.thumbnail?.startsWith("https://placehold.co")) {
    mernCourse.thumbnail = "/images/course-mern.jpg";
    await mernCourse.save();
  }

  let securityCourse = await Course.findOne({ title: "Web API Security Essentials" });
  if (!securityCourse) {
    securityCourse = await Course.create({
      title: "Web API Security Essentials",
      description:
        "Practical guide to password hashing, role-based access control, and input validation.",
      thumbnail: "/images/course-security.jpg",
      status: "active",
      createdBy: admin._id,
    });
  } else if (securityCourse.thumbnail?.startsWith("https://placehold.co")) {
    securityCourse.thumbnail = "/images/course-security.jpg";
    await securityCourse.save();
  }

  await Enrollment.findOneAndUpdate(
    { student: student._id, course: mernCourse._id },
    { $setOnInsert: { student: student._id, course: mernCourse._id, progressPercent: 0 } },
    { upsert: true, new: true },
  );

  let sampleTest = await Test.findOne({
    course: mernCourse._id,
    title: "MERN Core Concepts Quiz",
  });
  if (!sampleTest) {
    sampleTest = await Test.create({
      course: mernCourse._id,
      title: "MERN Core Concepts Quiz",
      description: "Check your understanding of Express middleware, JWT, and MongoDB indexes.",
      durationMinutes: 15,
      isActive: true,
      createdBy: admin._id,
    });

    await Question.insertMany([
      {
        test: sampleTest._id,
        prompt: "Which HTTP status code indicates an authenticated user lacks role permission?",
        options: ["400 Bad Request", "401 Unauthorized", "403 Forbidden", "404 Not Found"],
        correctOptionIndex: 2,
      },
      {
        test: sampleTest._id,
        prompt: "Why do we set select: false on passwordHash and correctOptionIndex in Mongoose?",
        options: [
          "To make MongoDB faster at sorting",
          "To prevent sensitive fields from being returned in queries by default",
          "To encrypt the database automatically",
          "To skip schema validation",
        ],
        correctOptionIndex: 1,
      },
      {
        test: sampleTest._id,
        prompt: "Which index enforces one enrollment per student per course?",
        options: [
          "A single-field index on student",
          "A unique compound index on { student: 1, course: 1 }",
          "A text index on description",
          "No index is needed",
        ],
        correctOptionIndex: 1,
      },
    ]);
  }

  const [userCount, courseCount, testCount, questionCount] = await Promise.all([
    User.countDocuments(),
    Course.countDocuments(),
    Test.countDocuments(),
    Question.countDocuments(),
  ]);

  console.log("Seed complete:", {
    users: userCount,
    courses: courseCount,
    tests: testCount,
    questions: questionCount,
  });
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
