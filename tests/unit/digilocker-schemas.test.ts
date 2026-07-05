/**
 * Unit tests for src/lib/schemas/digilocker.ts.
 */
import { describe, it, expect } from "vitest";
import {
  fetchDigilockerDocSchema,
  digilockerDocSummarySchema,
  revokeDigilockerDocSchema,
  DIGILOCKER_DOC_TYPES,
} from "@/lib/schemas/digilocker";

describe("digilocker schemas", () => {
  describe("fetchDigilockerDocSchema", () => {
    it("accepts a valid fetch request", () => {
      const r = fetchDigilockerDocSchema.safeParse({
        docUri: "in.gov.uidai-AADHAAR-X",
        docType: "aadhaar",
        purpose: "profile_verification",
        policyVersion: "v1.0.0",
      });
      expect(r.success).toBe(true);
    });

    it("rejects missing docUri", () => {
      const r = fetchDigilockerDocSchema.safeParse({
        docType: "aadhaar",
        purpose: "profile_verification",
        policyVersion: "v1.0.0",
      });
      expect(r.success).toBe(false);
    });

    it("rejects an unknown docType", () => {
      const r = fetchDigilockerDocSchema.safeParse({
        docUri: "x",
        docType: "voter_id",
        purpose: "p",
        policyVersion: "v1",
      });
      expect(r.success).toBe(false);
    });

    it("requires a non-trivial purpose", () => {
      const r = fetchDigilockerDocSchema.safeParse({
        docUri: "x",
        docType: "aadhaar",
        purpose: "p",
        policyVersion: "v1.0.0",
      });
      expect(r.success).toBe(false);
    });
  });

  describe("digilockerDocSummarySchema", () => {
    it("accepts a full summary", () => {
      const r = digilockerDocSummarySchema.safeParse({
        id: "11111111-1111-1111-1111-111111111111",
        docUri: "in.gov.uidai-AADHAAR-X",
        docType: "aadhaar",
        issuer: "UIDAI",
        issuedAt: "2018-04-12",
        expiresAt: null,
        fetchedAt: "2026-07-04T10:00:00Z",
        revokedAt: null,
        consentId: "22222222-2222-2222-2222-222222222222",
        redacted: {
          name: "Ananya",
          maskedId: "XXXX-XXXX-1234",
          dob: "2000-05-15",
          gender: "F",
          address: null,
        },
      });
      expect(r.success).toBe(true);
    });

    it("rejects invalid uuid on id", () => {
      const r = digilockerDocSummarySchema.safeParse({
        id: "not-a-uuid",
        docUri: "x",
        docType: "aadhaar",
        issuer: null,
        issuedAt: null,
        expiresAt: null,
        fetchedAt: "2026-07-04T10:00:00Z",
        revokedAt: null,
        consentId: "22222222-2222-2222-2222-222222222222",
        redacted: {},
      });
      expect(r.success).toBe(false);
    });
  });

  describe("revokeDigilockerDocSchema", () => {
    it("accepts an empty body", () => {
      const r = revokeDigilockerDocSchema.safeParse({});
      expect(r.success).toBe(true);
    });

    it("accepts an optional note", () => {
      const r = revokeDigilockerDocSchema.safeParse({ note: "user asked" });
      expect(r.success).toBe(true);
    });

    it("rejects a 501-char note", () => {
      const r = revokeDigilockerDocSchema.safeParse({ note: "x".repeat(501) });
      expect(r.success).toBe(false);
    });
  });

  describe("DIGILOCKER_DOC_TYPES", () => {
    it("contains the canonical 9 doc types", () => {
      expect(DIGILOCKER_DOC_TYPES).toEqual([
        "aadhaar",
        "pan",
        "degree",
        "marksheet_10th",
        "marksheet_12th",
        "marksheet_graduation",
        "passport",
        "driving_license",
        "other",
      ]);
    });
  });
});
