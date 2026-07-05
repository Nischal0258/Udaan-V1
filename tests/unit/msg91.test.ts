/**
 * Unit tests for src/lib/msg91.ts.
 *
 * Uses the dev fallback (no MSG91_AUTH_KEY). Tests run with NODE_ENV
 * defaulting to "test", which keeps the dev path active.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  sendOtp,
  verifyOtp,
  isInCooldown,
  _resetCooldown,
  phoneSchema,
  OtpCooldownError,
} from "@/lib/msg91";

describe("msg91 (dev fallback)", () => {
  beforeEach(() => {
    _resetCooldown();
    delete process.env.MSG91_AUTH_KEY;
    // Clear any leftover dev OTP env vars
    delete process.env.MSG91_DEV_OTP_919876543210;
    delete process.env.MSG91_DEV_OTP_14155551234;
  });

  afterEach(() => {
    _resetCooldown();
  });

  describe("phoneSchema", () => {
    it("accepts E.164 format", () => {
      expect(phoneSchema.safeParse("+919876543210").success).toBe(true);
      expect(phoneSchema.safeParse("+14155551234").success).toBe(true);
    });

    it("rejects non-E.164", () => {
      expect(phoneSchema.safeParse("9876543210").success).toBe(false);
      expect(phoneSchema.safeParse("+0123456789").success).toBe(false);
      expect(phoneSchema.safeParse("+123").success).toBe(false);
      expect(phoneSchema.safeParse("abc").success).toBe(false);
    });
  });

  describe("sendOtp", () => {
    it("returns a dev OTP in dev fallback mode", async () => {
      const result = await sendOtp({ phone: "+919876543210" });
      expect(result.accepted).toBe(true);
      expect(result.devOtp).toMatch(/^\d{6}$/);
      expect(result.requestId).toMatch(/^dev-/);
      expect(result.expiresInSeconds).toBeGreaterThan(0);
    });

    it("respects overrideOtp in dev", async () => {
      const result = await sendOtp({ phone: "+919876543210", overrideOtp: 123456 });
      expect(result.devOtp).toBe("123456");
    });

    it("throws OtpCooldownError on rapid repeat sends", async () => {
      await sendOtp({ phone: "+919876543210" });
      await expect(sendOtp({ phone: "+919876543210" })).rejects.toBeInstanceOf(OtpCooldownError);
    });

    it("isInCooldown tracks per-phone state", async () => {
      const phone = "+919876543210";
      expect(isInCooldown(phone)).toBe(false);
      await sendOtp({ phone });
      expect(isInCooldown(phone)).toBe(true);
    });

    it("validates input", async () => {
      await expect(sendOtp({ phone: "not-a-phone" })).rejects.toThrow();
    });
  });

  describe("verifyOtp", () => {
    it("rejects when no pending OTP for phone", async () => {
      const result = await verifyOtp({ phone: "+919876543210", otp: "123456" });
      expect(result.verified).toBe(false);
      expect(result.error).toBe("no_pending");
    });

    it("rejects when OTP doesn't match", async () => {
      process.env.MSG91_DEV_OTP_919876543210 = "111111";
      const result = await verifyOtp({ phone: "+919876543210", otp: "222222" });
      expect(result.verified).toBe(false);
      expect(result.error).toBe("invalid_otp");
    });

    it("accepts when OTP matches", async () => {
      process.env.MSG91_DEV_OTP_919876543210 = "654321";
      const result = await verifyOtp({ phone: "+919876543210", otp: "654321" });
      expect(result.verified).toBe(true);
      expect(result.accessToken).toMatch(/^dev-token-/);
      expect(result.error).toBeNull();
    });

    it("rejects OTP of wrong length (zod throws on parse)", async () => {
      // zod's .parse() throws on invalid input; callers wrap in safeParse
      // in route handlers. We document the behavior here.
      await expect(
        verifyOtp({ phone: "+919876543210", otp: "abc" }),
      ).rejects.toThrow(/OTP must be 4-6 digits/);
    });
  });
});
