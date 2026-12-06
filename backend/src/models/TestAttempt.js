import mongoose from "mongoose";

const answerEntrySchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },
    selectedOptionIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    isCorrect: {
      type: Boolean,
      required: true,
    },
  },
  { _id: false },
);

const testAttemptSchema = new mongoose.Schema(
  {
    test: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Test",
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["in_progress", "submitted"],
      default: "in_progress",
      required: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    answers: {
      type: [answerEntrySchema],
      default: [],
    },
    testTitleSnapshot: {
      type: String,
      default: "",
    },
    courseTitleSnapshot: {
      type: String,
      default: "",
    },
    questionSnapshots: {
      type: [
        new mongoose.Schema(
          {
            questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
            prompt: { type: String, required: true },
            options: { type: [String], required: true },
            correctOptionIndex: { type: Number, required: true, min: 0 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    score: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalQuestions: {
      type: Number,
      default: 0,
      min: 0,
    },
    percentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
  },
  { timestamps: true },
);

// Prevent multiple submissions or duplicate attempts for the same test by one student
testAttemptSchema.index({ test: 1, student: 1 }, { unique: true });
testAttemptSchema.index({ student: 1, submittedAt: -1 });
testAttemptSchema.index({ status: 1, submittedAt: -1 });

export const TestAttempt = mongoose.model("TestAttempt", testAttemptSchema);
