import { z } from "zod";

export const studentNumberSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{5,12}$/, "Student number must be 5-12 letters/numbers");

export const emailSchema = z
  .string()
  .trim()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address");

export const passwordSchema = z.string().min(1, "Password is required");

export const studentLoginSchema = z.object({
  studentNumber: studentNumberSchema,
  password: passwordSchema,
});

export const facultyLoginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export type StudentLoginInput = z.infer<typeof studentLoginSchema>;
export type FacultyLoginInput = z.infer<typeof facultyLoginSchema>;

// --- Organization onboarding (self-serve org head signup) -------------------

export const organizationSlugSchema = z
  .string()
  .trim()
  .regex(
    /^[a-z0-9][a-z0-9-]{2,29}$/,
    "Use 3-30 lowercase letters, numbers, or hyphens",
  );

export const organizationSignupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Organization name must be at least 2 characters")
      .max(100, "Organization name is too long"),
    slug: organizationSlugSchema,
    fullName: z.string().trim().min(2, "Your full name is required"),
    email: emailSchema,
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type OrganizationSignupInput = z.infer<typeof organizationSignupSchema>;
