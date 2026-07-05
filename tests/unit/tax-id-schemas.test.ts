/**
 * Unit tests for src/lib/schemas/tax-id.ts.
 */
import { describe, it, expect } from "vitest";
import {
  addTaxIdSchema,
  listTaxIdsQuerySchema,
  taxIdPairSchema,
} from "@/lib/schemas/tax-id";

describe("taxIdPairSchema", () => {
  it("accepts a known pair", () => {
    const r = taxIdPairSchema.safeParse({ jurisdiction: "US", identifierType: "SSN" });
    expect(r.success).toBe(true);
  });
  it("rejects an unknown pair", () => {
    const r = taxIdPairSchema.safeParse({ jurisdiction: "ZZ", identifierType: "FOO" });
    expect(r.success).toBe(false);
  });
  it("rejects a lowercase country code", () => {
    const r = taxIdPairSchema.safeParse({ jurisdiction: "us", identifierType: "SSN" });
    expect(r.success).toBe(false);
  });
  it("rejects a 3-char country code", () => {
    const r = taxIdPairSchema.safeParse({ jurisdiction: "USA", identifierType: "SSN" });
    expect(r.success).toBe(false);
  });
});

describe("addTaxIdSchema", () => {
  it("accepts a minimal valid input", () => {
    const r = addTaxIdSchema.safeParse({
      jurisdiction: "US",
      identifierType: "SSN",
      value: "123-45-6789",
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.verifySource).toBe("self_attested");
  });
  it("accepts an explicit verifySource", () => {
    const r = addTaxIdSchema.safeParse({
      jurisdiction: "US",
      identifierType: "SSN",
      value: "123-45-6789",
      verifySource: "manual",
    });
    expect(r.success).toBe(true);
  });
  it("rejects an unknown verifySource", () => {
    const r = addTaxIdSchema.safeParse({
      jurisdiction: "US",
      identifierType: "SSN",
      value: "123-45-6789",
      verifySource: "sniffed",
    });
    expect(r.success).toBe(false);
  });
  it("rejects an empty value", () => {
    const r = addTaxIdSchema.safeParse({
      jurisdiction: "US",
      identifierType: "SSN",
      value: "",
    });
    expect(r.success).toBe(false);
  });
  it("rejects a value longer than 64 chars", () => {
    const r = addTaxIdSchema.safeParse({
      jurisdiction: "US",
      identifierType: "SSN",
      value: "x".repeat(65),
    });
    expect(r.success).toBe(false);
  });
  it("rejects an unknown pair (US + ZZZ)", () => {
    const r = addTaxIdSchema.safeParse({
      jurisdiction: "US",
      identifierType: "ZZZ",
      value: "123",
    });
    expect(r.success).toBe(false);
  });
});

describe("listTaxIdsQuerySchema", () => {
  it("accepts no jurisdiction (lists all)", () => {
    const r = listTaxIdsQuerySchema.safeParse({});
    expect(r.success).toBe(true);
  });
  it("accepts a valid country code", () => {
    const r = listTaxIdsQuerySchema.safeParse({ jurisdiction: "DE" });
    expect(r.success).toBe(true);
  });
  it("rejects a lowercase country code", () => {
    const r = listTaxIdsQuerySchema.safeParse({ jurisdiction: "de" });
    expect(r.success).toBe(false);
  });
});
