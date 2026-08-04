/**
 * Zod schemas for the student profile.
 *
 * The fields mirror the `profiles` table columns. Validation is shared
 * between the API route, the onboarding wizard, and the /me editor so
 * what the client submits always matches what the server will accept.
 */
import { z } from "zod";

/** ISO-3166-1 alpha-2 country code, two uppercase letters. */
export const countryCodeSchema = z
  .string()
  .length(2, "Use ISO 3166-1 alpha-2 country code (e.g., US, UK, DE)")
  .regex(/^[A-Z]{2}$/, "Use uppercase ISO 3166-1 alpha-2");

export const ENGLISH_TEST_TYPES = ["IELTS", "TOEFL", "PTE", "Duolingo", "other"] as const;
export type EnglishTestType = (typeof ENGLISH_TEST_TYPES)[number];

export const englishTestSchema = z.object({
  type: z.enum(ENGLISH_TEST_TYPES),
  score: z.number().min(0).max(120),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  expiry: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
});
export type EnglishTestInput = z.infer<typeof englishTestSchema>;

/** The non-empty partial form used by PUT /api/profile and the /me editor. */
export const profileUpdateSchema = z
  .object({
    primary_goal: z.enum(["study_india", "study_abroad", "work_india", "work_abroad"]).nullable().default(null),
    fields_of_interest: z.array(z.string()).max(10).default([]),
    preferred_locations: z.array(z.string()).max(10).default([]),
    expected_salary: z.number().min(0).max(100_000_000).nullable().default(null),
    expected_salary_currency: z.string().nullable().default(null),
    entrance_exams: z.array(z.string()).max(20).default([]),
    targetCountries: z.array(countryCodeSchema).max(20).default([]),
    intendedProgramType: z
      .enum([
        "undergraduate",
        "masters",
        "mba",
        "phd",
        "professional",
        "scholarship",
        "internship",
        "other",
      ])
      .nullable()
      .default(null),
    budgetInr: z.number().min(0).max(100_000_000).nullable().default(null),
    currentEducationLevel: z.string().max(120).nullable().default(null),
    currentInstitution: z.string().max(180).nullable().default(null),
    graduationYear: z
      .number()
      .int()
      .min(1990)
      .max(2100)
      .nullable()
      .default(null),
    gpa: z.number().min(0).max(10).nullable().default(null),
    englishTest: englishTestSchema.nullable().default(null),
    workExperienceYears: z.number().int().min(0).max(80).default(0),
    preferredIntake: z.string().max(60).nullable().default(null),
    bio: z.string().max(1000).nullable().default(null),
    avatarUrl: z.string().url().nullable().default(null),
  })
  .partial();
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

/** The onboarding-completion form: the minimum the wizard must collect. */
export const onboardingSchema = z.object({
  primary_goal: z.enum(["study_india", "study_abroad", "work_india", "work_abroad"]),
  fields_of_interest: z.array(z.string()).min(1, "Pick at least one field of interest").max(10),
  preferred_locations: z.array(z.string()).max(10).default([]),
  expected_salary: z.number().min(0).max(100_000_000).nullable().default(null),
  expected_salary_currency: z.string().nullable().default(null),
  entrance_exams: z.array(z.string()).max(20).default([]),
  targetCountries: z.array(countryCodeSchema).max(20).default([]),
  intendedProgramType: z.enum([
    "undergraduate",
    "masters",
    "mba",
    "phd",
    "professional",
    "scholarship",
    "internship",
    "other",
  ]),
  budgetInr: z.number().min(0).max(100_000_000).nullable().default(null),
  currentEducationLevel: z.string().min(1).max(120),
  currentInstitution: z.string().min(1).max(180),
  graduationYear: z.number().int().min(1990).max(2100).nullable(),
  gpa: z.number().min(0).max(10).nullable(),
  englishTest: englishTestSchema.nullable().default(null),
  preferredIntake: z.string().max(60).nullable().default(null),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;
