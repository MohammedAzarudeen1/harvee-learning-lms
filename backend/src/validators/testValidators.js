import { z } from "zod";

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const testIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid test ID format"),
  }),
});

export const questionDeleteParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid test ID format"),
    questionId: z.string().regex(objectIdRegex, "Invalid question ID format"),
  }),
});

export const attemptIdParamSchema = z.object({
  params: z.object({
    attemptId: z.string().regex(objectIdRegex, "Invalid attempt ID format"),
  }),
});

export const createTestSchema = z.object({
  body: z
    .object({
      courseId: z.string().regex(objectIdRegex, "Valid courseId is required"),
      title: z.string().trim().min(3, "Test title must be at least 3 characters").max(120),
      description: z.string().trim().max(1000).optional(),
      durationMinutes: z
        .number()
        .int("Duration must be a whole number of minutes")
        .min(1, "Duration must be at least 1 minute")
        .max(300, "Duration cannot exceed 300 minutes"),
      isActive: z.boolean().optional(),
    })
    .strict(),
});

export const updateTestSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid test ID format"),
  }),
  body: z
    .object({
      title: z.string().trim().min(3).max(120).optional(),
      description: z.string().trim().max(1000).optional(),
      durationMinutes: z.number().int().min(1).max(300).optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one test field must be provided for update",
    }),
});

export const updateTestStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid test ID format"),
  }),
  body: z
    .object({
      isActive: z.boolean(),
    })
    .strict(),
});

export const addQuestionSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid test ID format"),
  }),
  body: z
    .object({
      prompt: z.string().trim().min(3, "Question prompt must be at least 3 characters").max(1000),
      options: z
        .array(z.string().trim().min(1, "Option text cannot be empty").max(300))
        .min(2, "At least 2 options are required")
        .max(6, "At most 6 options are allowed"),
      correctOptionIndex: z.number().int().min(0),
    })
    .strict()
    .refine((data) => data.correctOptionIndex < data.options.length, {
      message: "correctOptionIndex must match one of the provided options",
      path: ["correctOptionIndex"],
    }),
});

export const submitTestSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid test ID format"),
  }),
  body: z
    .object({
      answers: z
        .array(
          z
            .object({
              questionId: z.string().regex(objectIdRegex, "Invalid questionId"),
              selectedOptionIndex: z.number().int().min(0),
            })
            .strict(),
        )
        .max(200),
    })
    .strict(),
});
