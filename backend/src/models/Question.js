import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
    test: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Test",
      required: true,
    },
    prompt: {
      type: String,
      required: [true, "Question prompt is required"],
      trim: true,
      minlength: [3, "Question prompt must be at least 3 characters"],
      maxlength: [1000, "Question prompt cannot exceed 1000 characters"],
    },
    options: {
      type: [String],
      required: true,
      validate: [
        {
          validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 6,
          message: "Each question must have between 2 and 6 answer options",
        },
        {
          validator: (arr) => arr.every((opt) => typeof opt === "string" && opt.trim().length > 0),
          message: "All answer options must be non-empty strings",
        },
      ],
    },
    // Hidden by default so student queries never leak answer keys
    correctOptionIndex: {
      type: Number,
      required: true,
      select: false,
      validate: {
        validator: function (val) {
          return (
            Number.isInteger(val) &&
            val >= 0 &&
            Array.isArray(this.options) &&
            val < this.options.length
          );
        },
        message: "correctOptionIndex must point to a valid option index",
      },
    },
  },
  { timestamps: true },
);

questionSchema.index({ test: 1, createdAt: 1 });

export const Question = mongoose.model("Question", questionSchema);
