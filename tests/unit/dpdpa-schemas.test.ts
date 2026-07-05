/**
 * Unit tests for the DPDPA schemas.
 */
import { describe, it, expect } from "vitest";
import {
  exportRequestSchema,
  correctionRequestSchema,
  dpdpaDeleteRequestSchema,
  consentWithdrawSchema,
  grievanceCreateSchema,
  nomineeCreateSchema,
  nomineeUpdateSchema,
  DPDPA_POLICY_VERSION,
} from "@/lib/schemas/dpdpa";

describe("DPDPA / exportRequestSchema", () => {
  it("defaults to json format", () => {
    const r = exportRequestSchema.parse({});
    expect(r.format).toBe("json");
  });
  it("rejects non-json format (v1 limitation)", () => {
    expect(() => exportRequestSchema.parse({ format: "csv" })).toThrow();
  });
  it("accepts an optional note", () => {
    const r = exportRequestSchema.parse({ note: "hello" });
    expect(r.note).toBe("hello");
  });
});

describe("DPDPA / correctionRequestSchema", () => {
  it("requires at least one correction", () => {
    expect(() => correctionRequestSchema.parse({ corrections: [] })).toThrow();
  });
  it("accepts a single correction", () => {
    const r = correctionRequestSchema.parse({
      corrections: [{ field: "user.full_name", value: "New Name" }],
    });
    expect(r.corrections.length).toBe(1);
  });
  it("caps at 20 corrections per request", () => {
    const corrections = Array.from({ length: 21 }, (_, i) => ({
      field: "profile.bio",
      value: `bio ${i}`,
    }));
    expect(() =>
      correctionRequestSchema.parse({ corrections }),
    ).toThrow();
  });
  it("rejects unknown fields", () => {
    expect(() =>
      correctionRequestSchema.parse({
        corrections: [{ field: "profile.unknown", value: "x" }],
      }),
    ).toThrow();
  });
});

describe("DPDPA / dpdpaDeleteRequestSchema", () => {
  it("requires explicit grace period acknowledgement", () => {
    expect(() =>
      dpdpaDeleteRequestSchema.parse({ reason: "user_request", acknowledgedGracePeriod: false }),
    ).toThrow();
  });
  it("accepts the canonical four reasons", () => {
    for (const reason of ["user_request", "consent_withdrawn_all", "platform_purge", "fraud"] as const) {
      expect(() =>
        dpdpaDeleteRequestSchema.parse({ reason, acknowledgedGracePeriod: true }),
      ).not.toThrow();
    }
  });
  it("rejects unknown reasons", () => {
    expect(() =>
      dpdpaDeleteRequestSchema.parse({ reason: "because", acknowledgedGracePeriod: true }),
    ).toThrow();
  });
});

describe("DPDPA / consentWithdrawSchema", () => {
  it("accepts the 'all' sentinel", () => {
    const r = consentWithdrawSchema.parse({ purpose: "all" });
    expect(r.purpose).toBe("all");
  });
  it("accepts every individual purpose", () => {
    for (const p of [
      "account_creation",
      "profile_storage",
      "mentor_chat_memory",
      "document_storage",
      "marketing_emails",
      "analytics",
      "third_party_sharing",
    ] as const) {
      expect(() => consentWithdrawSchema.parse({ purpose: p })).not.toThrow();
    }
  });
  it("rejects unknown purposes", () => {
    expect(() => consentWithdrawSchema.parse({ purpose: "made_up" })).toThrow();
  });
  it("sets the default policy version to 1.0.0", () => {
    const r = consentWithdrawSchema.parse({ purpose: "analytics" });
    expect(r.policyVersion).toBe(DPDPA_POLICY_VERSION);
    expect(r.policyVersion).toBe("1.0.0");
  });
});

describe("DPDPA / grievanceCreateSchema", () => {
  it("requires a subject of at least 5 chars", () => {
    expect(() =>
      grievanceCreateSchema.parse({ subject: "hi", body: "long enough body", category: "other" }),
    ).toThrow();
  });
  it("requires a body of at least 10 chars", () => {
    expect(() =>
      grievanceCreateSchema.parse({ subject: "Valid subject", body: "short", category: "other" }),
    ).toThrow();
  });
  it("rejects unknown categories", () => {
    expect(() =>
      grievanceCreateSchema.parse({
        subject: "Valid subject",
        body: "Long enough body text",
        category: "made_up",
      }),
    ).toThrow();
  });
  it("accepts the canonical fields", () => {
    const r = grievanceCreateSchema.parse({
      subject: "My data was leaked",
      body: "I want to know who accessed my Aadhaar",
      category: "unauthorized_access",
    });
    expect(r.category).toBe("unauthorized_access");
    expect(r.subject).toBe("My data was leaked");
  });
});

describe("DPDPA / nomineeCreateSchema", () => {
  it("requires full name", () => {
    expect(() =>
      nomineeCreateSchema.parse({ fullName: "", relationship: "parent" }),
    ).toThrow();
  });
  it("rejects invalid phone", () => {
    expect(() =>
      nomineeCreateSchema.parse({
        fullName: "Ramesh",
        relationship: "parent",
        phone: "not-a-phone",
      }),
    ).toThrow();
  });
  it("accepts all relationships", () => {
    for (const r of ["parent", "guardian", "spouse", "sibling", "other"] as const) {
      expect(() => nomineeCreateSchema.parse({ fullName: "X", relationship: r })).not.toThrow();
    }
  });
  it("accepts an empty permissions list (nominee exists but does nothing)", () => {
    const r = nomineeCreateSchema.parse({ fullName: "X", relationship: "parent" });
    expect(r.permissions).toEqual([]);
  });
});

describe("DPDPA / nomineeUpdateSchema", () => {
  it("accepts partial updates", () => {
    const r = nomineeUpdateSchema.parse({ fullName: "Updated" });
    expect(r.fullName).toBe("Updated");
  });
  it("accepts isActive toggle", () => {
    const r = nomineeUpdateSchema.parse({ isActive: false });
    expect(r.isActive).toBe(false);
  });
});
