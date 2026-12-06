import { z } from "zod";

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

const optionalThumbnailUrl = z
  .string()
  .trim()
  .optional()
  .refine(
    (val) => {
      if (!val) return true;
      if (/^\/images\/[a-zA-Z0-9._-]+$/.test(val)) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Thumbnail must be a valid http://, https://, or /images/ path" },
  );

export const courseIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid course ID format"),
  }),
});

export const createCourseSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
      description: z
        .string()
        .trim()
        .min(10, "Description must be at least 10 characters")
        .max(2000),
      thumbnail: optionalThumbnailUrl,
      status: z.enum(["active", "disabled"]).optional(),
    })
    .strict(),
});

export const updateCourseSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid course ID format"),
  }),
  body: z
    .object({
      title: z.string().trim().min(3, "Title must be at least 3 characters").max(120).optional(),
      description: z
        .string()
        .trim()
        .min(10, "Description must be at least 10 characters")
        .max(2000)
        .optional(),
      thumbnail: optionalThumbnailUrl,
      status: z.enum(["active", "disabled"]).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one course field must be provided for update",
    }),
});

export const updateCourseStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid course ID format"),
  }),
  body: z
    .object({
      status: z.enum(["active", "disabled"]),
    })
    .strict(),
});
