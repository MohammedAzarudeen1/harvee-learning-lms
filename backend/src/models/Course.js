import mongoose from "mongoose";

const DEFAULT_THUMBNAIL_URL = "/images/course-mern.jpg";

function isValidThumbnailUrl(value) {
  if (!value) return true;
  if (/^\/images\/[a-zA-Z0-9._-]+$/.test(value)) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Course title is required"],
      trim: true,
      minlength: [3, "Course title must be at least 3 characters"],
      maxlength: [120, "Course title cannot exceed 120 characters"],
    },
    description: {
      type: String,
      required: [true, "Course description is required"],
      trim: true,
      minlength: [10, "Course description must be at least 10 characters"],
      maxlength: [2000, "Course description cannot exceed 2000 characters"],
    },
    thumbnail: {
      type: String,
      trim: true,
      default: DEFAULT_THUMBNAIL_URL,
      validate: {
        validator: isValidThumbnailUrl,
        message: "Thumbnail must be a valid http://, https://, or /images/ path",
      },
    },
    status: {
      type: String,
      enum: ["active", "disabled"],
      default: "active",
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

courseSchema.index({ deletedAt: 1, status: 1, createdAt: -1 });

export const Course = mongoose.model("Course", courseSchema);
