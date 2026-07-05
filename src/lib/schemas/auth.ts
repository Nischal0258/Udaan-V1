/**
 * Zod schemas for auth-related inputs.
 *
 * Centralized so the API routes, the Playwright E2E, and the unit tests all
 * validate against the same shapes. Keep these in sync with src/lib/db.types.ts
 * (TypeScript types) and supabase/migrations (Postgres enums).
 */
import { z } from "zod";
import { phoneSchema } from "@/lib/msg91";

// =====================================================================
// Phone OTP
// =====================================================================

export const requestOtpSchema = z.object({
  phone: phoneSchema,
});
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;

export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  otp: z.string().regex(/^\d{4,6}$/, "OTP must be 4-6 digits"),
});
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

// =====================================================================
// Signup
// =====================================================================

/**
 * Purposes the user must explicitly consent to at signup. These match the
 * `consent_purpose` Postgres enum in migration 1.
 */
export const SIGNUP_CONSENT_PURPOSES = [
  "account_creation",
  "profile_storage",
  "mentor_chat_memory",
  "document_storage",
] as const;
export type SignupConsentPurpose = (typeof SIGNUP_CONSENT_PURPOSES)[number];

export const signupSchema = z.object({
  phone: phoneSchema,
  /** Phone-verified access token returned from the verify-otp step. */
  otpToken: z.string().min(1, "OTP must be verified first"),
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(120, "Name too long"),
  /** ISO date string. Used to compute is_minor for parental-consent flow. */
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be YYYY-MM-DD")
    .refine((d) => !Number.isNaN(Date.parse(d)), "Invalid date"),
  /**
   * Each purpose must be explicitly granted. Withdrawal is also accepted
   * (granted: false) but then the user will be blocked from features that
   * require that purpose.
   */
  consents: z
    .array(
      z.object({
        purpose: z.enum(SIGNUP_CONSENT_PURPOSES),
        granted: z.boolean(),
      }),
    )
    .min(1, "At least one consent must be acknowledged"),
  /** Policy version the user agreed to. Captured for DPDPA auditability. */
  policyVersion: z.string().min(1, "Policy version required"),
});
export type SignupInput = z.infer<typeof signupSchema>;

// =====================================================================
// Account deletion
// =====================================================================

export const deleteAccountSchema = z.object({
  /** DPDPA right being exercised. */
  reason: z.enum([
    "user_request",
    "consent_withdrawn_all",
    "platform_purge",
    "fraud",
  ]),
  /** Optional human note. */
  note: z.string().max(500).optional(),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
