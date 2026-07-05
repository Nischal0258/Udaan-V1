/**
 * Unit tests for src/lib/digilocker.ts (sandbox + redaction).
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  isDigilockerSandboxEnabled,
  buildAuthorizeUrl,
  exchangeCodeForToken,
  fetchDocumentFromDigilocker,
  listAvailableDocuments,
  redactDocumentData,
  DigilockerNetworkError,
  DigilockerNotFoundError,
} from "@/lib/digilocker";

describe("digilocker (sandbox)", () => {
  beforeEach(() => {
    // Ensure sandbox mode is active for this suite. The digilocker helper
    // inspects `process.env.DIGILOCKER_CLIENT_ID` and `process.env.NODE_ENV`
    // at runtime; we re-read them on every call, so toggling via `vi.stubEnv`
    // is the supported way to control the behaviour per test.
    vi.stubEnv("DIGILOCKER_CLIENT_ID", "");
    vi.stubEnv("NODE_ENV", "test");
  });

  describe("isDigilockerSandboxEnabled", () => {
    it("returns true when no client id and not production", () => {
      vi.stubEnv("DIGILOCKER_CLIENT_ID", "");
      vi.stubEnv("NODE_ENV", "test");
      expect(isDigilockerSandboxEnabled()).toBe(true);
    });

    it("returns false when client id is set", () => {
      vi.stubEnv("DIGILOCKER_CLIENT_ID", "test-client");
      vi.stubEnv("NODE_ENV", "test");
      expect(isDigilockerSandboxEnabled()).toBe(false);
    });

    it("returns false in production", () => {
      vi.stubEnv("DIGILOCKER_CLIENT_ID", "");
      vi.stubEnv("NODE_ENV", "production");
      expect(isDigilockerSandboxEnabled()).toBe(false);
    });
  });

  describe("buildAuthorizeUrl", () => {
    it("returns a /api/digilocker/sandbox-callback URL in sandbox mode", () => {
      const url = buildAuthorizeUrl({
        state: "abc123",
        redirectUri: "http://localhost:3000/api/digilocker/callback",
      });
      expect(url).toMatch(/^\/api\/digilocker\/sandbox-callback\?/);
      expect(url).toContain("state=abc123");
      expect(url).toContain("redirect_uri=");
    });
  });

  describe("exchangeCodeForToken", () => {
    it("returns a synthetic token in sandbox mode", async () => {
      const result = await exchangeCodeForToken({
        code: "fake-code",
        redirectUri: "http://localhost:3000/api/digilocker/callback",
      });
      expect(result.accessToken).toBe("sandbox-token-fake-code");
      expect(result.expiresIn).toBeGreaterThan(0);
    });
  });

  describe("fetchDocumentFromDigilocker", () => {
    it("returns the synthetic Aadhaar payload for the demo URI", async () => {
      const result = await fetchDocumentFromDigilocker({
        docUri: "in.gov.uidai-AADHAAR-DEMO-0000-0000",
        accessToken: "sandbox-token-x",
      });
      expect(result.docType).toBe("aadhaar");
      expect(result.issuer).toBe("UIDAI");
      expect(result.data).toMatchObject({
        name: "Ananya Sharma",
        aadhaar_masked: "XXXX-XXXX-1234",
      });
    });

    it("throws DigilockerNotFoundError for an unknown URI", async () => {
      await expect(
        fetchDocumentFromDigilocker({
          docUri: "in.gov.unknown-NOT-REGISTERED",
          accessToken: "sandbox-token-x",
        }),
      ).rejects.toBeInstanceOf(DigilockerNotFoundError);
    });
  });

  describe("listAvailableDocuments", () => {
    it("returns the three synthetic sandbox docs", async () => {
      const docs = await listAvailableDocuments("sandbox-token-x");
      expect(docs.length).toBe(3);
      expect(docs.map((d) => d.docType).sort()).toEqual(
        ["aadhaar", "marksheet_10th", "pan"].sort(),
      );
      expect(docs.every((d) => typeof d.displayName === "string" && d.displayName.length > 0)).toBe(
        true,
      );
    });
  });
});

describe("redactDocumentData", () => {
  it("extracts name, maskedId, dob, gender, address from an Aadhaar payload", () => {
    const r = redactDocumentData("aadhaar", {
      name: "Ananya Sharma",
      aadhaar_masked: "XXXX-XXXX-1234",
      dob: "2000-05-15",
      gender: "F",
      address: "12, MG Road, Bengaluru",
    });
    expect(r).toEqual({
      name: "Ananya Sharma",
      maskedId: "XXXX-XXXX-1234",
      dob: "2000-05-15",
      gender: "F",
      address: "12, MG Road, Bengaluru",
    });
  });

  it("prefers aadhaar_masked for an Aadhaar doc when both are present", () => {
    const r = redactDocumentData("aadhaar", {
      name: "Ananya",
      aadhaar_masked: "XXXX-XXXX-1234",
      pan_masked: "ABCDE****A",
      dob: "2000-05-15",
    });
    expect(r.maskedId).toBe("XXXX-XXXX-1234");
  });

  it("prefers pan_masked for a PAN doc when both are present", () => {
    const r = redactDocumentData("pan", {
      name: "Ananya",
      aadhaar_masked: "XXXX-XXXX-1234",
      pan_masked: "ABCDE****A",
      dob: "2000-05-15",
    });
    expect(r.maskedId).toBe("ABCDE****A");
  });

  it("returns nulls for missing fields", () => {
    const r = redactDocumentData("degree", {});
    expect(r).toEqual({
      name: null,
      maskedId: null,
      dob: null,
      gender: null,
      address: null,
    });
  });

  it("ignores non-string fields", () => {
    const r = redactDocumentData("other", {
      name: 42,
      dob: { year: 2000 },
    });
    expect(r.name).toBeNull();
    expect(r.dob).toBeNull();
  });
});

describe("error classes", () => {
  it("DigilockerNetworkError is a proper Error subclass", () => {
    const e = new DigilockerNetworkError("boom");
    expect(e).toBeInstanceOf(Error);
    expect(e.name).toBe("DigilockerNetworkError");
    expect(e.message).toBe("boom");
  });
  it("DigilockerNotFoundError is a proper Error subclass", () => {
    const e = new DigilockerNotFoundError("missing");
    expect(e).toBeInstanceOf(Error);
    expect(e.name).toBe("DigilockerNotFoundError");
  });
});
