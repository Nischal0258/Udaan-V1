/**
 * Unit tests for src/lib/schemas/auth.ts.
 */
import { describe, it, expect } from "vitest";
import {
  requestOtpSchema,
  verifyOtpSchema,
  signupSchema,
  deleteAccountSchema,
  SIGNUP_CONSENT_PURPOSES,
} from "@/lib/schemas/auth";

describe("auth schemas", () => {
  describe("requestOtpSchema", () => {
    it("accepts a valid E.164 phone", () => {
      expect(requestOtpSchema.safeParse({ phone: "+919876543210" }).success).toBe(true);
    });

    it("rejects a bad phone", () => {
      expect(requestOtpSchema.safeParse({ phone: "abc" }).success).toBe(false);
    });
  });

  describe("verifyOtpSchema", () => {
    it("accepts phone + 4-6 digit otp", () => {
      expect(verifyOtpSchema.safeParse({ phone: "+919876543210", otp: "1234" }).success).toBe(true);
      expect(verifyOtpSchema.safeParse({ phone: "+919876543210", otp: "123456" }).success).toBe(true);
    });

    it("rejects otp with letters", () => {
      expect(verifyOtpSchema.safeParse({ phone: "+919876543210", otp: "12ab" }).success).toBe(false);
    });
  });

  describe("signupSchema", () => {
    const valid = {
      phone: "+919876543210",
      otpToken: "token-abc",
      fullName: "Ananya Sharma",
      dateOfBirth: "2000-05-15",
      policyVersion: "v1.0.0",
      consents: SIGNUP_CONSENT_PURPOSES.map((purpose) => ({ purpose, granted: true })),
    };

    it("accepts a fully-populated valid signup", () => {
      expect(signupSchema.safeParse(valid).success).toBe(true);
    });

    it("requires consents", () => {
      const noConsents = { ...valid, consents: [] };
      expect(signupSchema.safeParse(noConsents).success).toBe(false);
    });

    it("requires YYYY-MM-DD date of birth", () => {
      const bad = { ...valid, dateOfBirth: "15-05-2000" };
      expect(signupSchema.safeParse(bad).success).toBe(false);
    });

    it("rejects unknown consent purpose", () => {
      const bad = {
        ...valid,
        consents: [{ purpose: "marketing_emails", granted: true }],
      };
      expect(signupSchema.safeParse(bad).success).toBe(false);
    });

    it("accepts a mix of granted and declined consents", () => {
      const mix = {
        ...valid,
        consents: [
          { purpose: "account_creation", granted: true },
          { purpose: "profile_storage", granted: false },
        ],
      };
      expect(signupSchema.safeParse(mix).success).toBe(true);
    });
  });

  describe("deleteAccountSchema", () => {
    it("accepts valid reasons", () => {
      expect(deleteAccountSchema.safeParse({ reason: "user_request" }).success).toBe(true);
      expect(deleteAccountSchema.safeParse({ reason: "consent_withdrawn_all" }).success).toBe(true);
      expect(deleteAccountSchema.safeParse({ reason: "platform_purge" }).success).toBe(true);
      expect(deleteAccountSchema.safeParse({ reason: "fraud" }).success).toBe(true);
    });

    it("rejects unknown reason", () => {
      expect(deleteAccountSchema.safeParse({ reason: "because_i_said_so" }).success).toBe(false);
    });

    it("accepts optional note up to 500 chars", () => {
      expect(
        deleteAccountSchema.safeParse({ reason: "user_request", note: "Moving abroad" }).success,
      ).toBe(true);
      const longNote = "x".repeat(501);
      expect(
        deleteAccountSchema.safeParse({ reason: "user_request", note: longNote }).success,
      ).toBe(false);
    });
  });
});
