/**
 * Unit tests for src/lib/auth.ts (token + session helpers).
 *
 * The actual signup / Supabase interaction is integration territory; this
 * suite covers the pure-function helpers: phone normalization, JWT issuing
 * + verification (otp_token + session cookie).
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  normalizePhone,
  issueOtpToken,
  verifyOtpToken,
  issueSessionCookie,
  verifySessionCookie,
  SESSION_COOKIE_NAME,
  SESSION_TTL,
} from "@/lib/auth";

describe("auth helpers", () => {
  const originalSecret = process.env.OTP_TOKEN_SECRET;

  beforeEach(() => {
    process.env.OTP_TOKEN_SECRET = "test-secret-for-unit-tests";
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.OTP_TOKEN_SECRET;
    } else {
      process.env.OTP_TOKEN_SECRET = originalSecret;
    }
  });

  describe("normalizePhone", () => {
    it("strips a leading + and non-digits", () => {
      expect(normalizePhone("+91 98765 43210")).toBe("+919876543210");
    });

    it("adds +91 to a bare 10-digit Indian number", () => {
      expect(normalizePhone("9876543210")).toBe("+919876543210");
    });

    it("recognises a 12-digit number starting with 91", () => {
      expect(normalizePhone("919876543210")).toBe("+919876543210");
    });

    it("preserves other country codes", () => {
      expect(normalizePhone("+1 (415) 555-1234")).toBe("+14155551234");
    });
  });

  describe("otpToken (HMAC JWT)", () => {
    it("round-trips a valid token", () => {
      const token = issueOtpToken("+919876543210");
      const decoded = verifyOtpToken(token);
      expect(decoded).not.toBeNull();
      expect(decoded?.phone).toBe("+919876543210");
    });

    it("rejects a token with a tampered payload", () => {
      const token = issueOtpToken("+919876543210");
      const [h, , s] = token.split(".");
      // Tamper: change the payload but keep the original signature
      const tampered = `${h}.${Buffer.from(JSON.stringify({ phone: "+11111111111", iat: 0, exp: 9_999_999_999 }))
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")}.${s}`;
      expect(verifyOtpToken(tampered)).toBeNull();
    });

    it("rejects a token with a wrong signature", () => {
      const token = issueOtpToken("+919876543210");
      const [h, p] = token.split(".");
      const bad = `${h}.${p}.AAAA`;
      expect(verifyOtpToken(bad)).toBeNull();
    });

    it("rejects a malformed token (wrong segment count)", () => {
      expect(verifyOtpToken("a.b")).toBeNull();
      expect(verifyOtpToken("a.b.c.d")).toBeNull();
      expect(verifyOtpToken("")).toBeNull();
    });

    it("rejects an expired token", () => {
      const token = issueOtpToken("+919876543210");
      const [h, , s] = token.split(".");
      const now = Math.floor(Date.now() / 1000);
      const expired = JSON.stringify({ phone: "+919876543210", iat: now - 1200, exp: now - 100 });
      const expiredPayload = Buffer.from(expired)
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
      const tampered = `${h}.${expiredPayload}.${s}`;
      expect(verifyOtpToken(tampered)).toBeNull();
    });
  });

  describe("session cookie (HMAC JWT)", () => {
    it("round-trips a valid session", () => {
      const cookie = issueSessionCookie("user-id-1", "student");
      const decoded = verifySessionCookie(cookie);
      expect(decoded).not.toBeNull();
      expect(decoded?.userId).toBe("user-id-1");
      expect(decoded?.role).toBe("student");
    });

    it("returns null for missing cookie", () => {
      expect(verifySessionCookie(undefined)).toBeNull();
      expect(verifySessionCookie(null)).toBeNull();
      expect(verifySessionCookie("")).toBeNull();
    });

    it("returns null for tampered cookie", () => {
      const cookie = issueSessionCookie("user-id-1", "student");
      const parts = cookie.split(".");
      parts[1] = parts[1].slice(0, -2) + "AA";
      expect(verifySessionCookie(parts.join("."))).toBeNull();
    });

    it("rejects session with invalid role (defends enum drift)", () => {
      const cookie = issueSessionCookie("user-id-1", "student");
      const [h, _p, s] = cookie.split(".");
      // Forge a payload with an unknown role
      const now = Math.floor(Date.now() / 1000);
      const forged = JSON.stringify({ userId: "x", role: "superuser", iat: now, exp: now + 1000 });
      const forgedB64 = Buffer.from(forged)
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
      expect(verifySessionCookie(`${h}.${forgedB64}.${s}`)).toBeNull();
    });
  });

  describe("exports", () => {
    it("exposes the session cookie name and TTL", () => {
      expect(SESSION_COOKIE_NAME).toBe("bo_session");
      expect(SESSION_TTL).toBeGreaterThan(0);
    });
  });
});
