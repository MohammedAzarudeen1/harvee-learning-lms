import mongoose from "mongoose";

const testSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course is required for a test"],
    },
    title: {
      type: String,
      required: [true, "Test title is required"],
      trim: true,
      minlength: [3, "Test title must be at least 3 characters"],
      maxlength: [120, "Test title cannot exceed 120 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
      default: "",
    },
    durationMinutes: {
      type: Number,
      required: [true, "Test duration in minutes is required"],
      min: [1, "Duration must be at least 1 minute"],
      max: [300, "Duration cannot exceed 300 minutes"],
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

testSchema.index({ deletedAt: 1, course: 1, isActive: 1, createdAt: -1 });

export const Test = mongoose.model("Test", testSchema);
