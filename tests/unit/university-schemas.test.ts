/**
 * Unit tests for src/lib/schemas/university.ts.
 */
import { describe, it, expect } from "vitest";
import {
  createUniversitySchema,
  updateUniversitySchema,
  createPartnershipSchema,
  listUniversitiesQuerySchema,
  slugSchema,
  countryCodeSchema,
  UNIVERSITY_STATUSES,
  PARTNERSHIP_TYPES,
  PARTNERSHIP_STATUSES,
} from "@/lib/schemas/university";

describe("university schemas", () => {
  describe("slugSchema", () => {
    it("accepts a valid kebab-case slug", () => {
      expect(slugSchema.safeParse("iit-delhi").success).toBe(true);
    });
    it("rejects uppercase or special chars", () => {
      expect(slugSchema.safeParse("IIT Delhi").success).toBe(false);
      expect(slugSchema.safeParse("iit_delhi").success).toBe(false);
      expect(slugSchema.safeParse("iit--delhi").success).toBe(false);
    });
  });

  describe("countryCodeSchema", () => {
    it("accepts ISO alpha-2", () => {
      expect(countryCodeSchema.safeParse("US").success).toBe(true);
      expect(countryCodeSchema.safeParse("uk").success).toBe(false);
    });
  });

  describe("createUniversitySchema", () => {
    it("accepts a complete payload", () => {
      const r = createUniversitySchema.safeParse({
        name: "IIT Delhi",
        slug: "iit-delhi",
        country: "IN",
        website: "https://home.iitd.ac.in",
        status: "active",
        foundedYear: 1961,
        rankingGlobal: 174,
      });
      expect(r.success).toBe(true);
    });
    it("rejects an invalid status", () => {
      const r = createUniversitySchema.safeParse({
        name: "X",
        slug: "x",
        country: "XX",
        status: "deleted",
      });
      expect(r.success).toBe(false);
    });
  });

  describe("updateUniversitySchema", () => {
    it("accepts a single-field patch", () => {
      const r = updateUniversitySchema.safeParse({ name: "New name" });
      expect(r.success).toBe(true);
    });
  });

  describe("createPartnershipSchema", () => {
    it("accepts a complete payload", () => {
      const r = createPartnershipSchema.safeParse({
        universityId: "11111111-1111-1111-1111-111111111111",
        partnershipType: "research",
        partnershipSince: "2024-01-15",
      });
      expect(r.success).toBe(true);
    });
    it("rejects an invalid partnership type", () => {
      const r = createPartnershipSchema.safeParse({
        universityId: "11111111-1111-1111-1111-111111111111",
        partnershipType: "marriage",
        partnershipSince: "2024-01-15",
      });
      expect(r.success).toBe(false);
    });
    it("rejects a bad date", () => {
      const r = createPartnershipSchema.safeParse({
        universityId: "11111111-1111-1111-1111-111111111111",
        partnershipType: "research",
        partnershipSince: "01/15/2024",
      });
      expect(r.success).toBe(false);
    });
  });

  describe("listUniversitiesQuerySchema", () => {
    it("applies defaults", () => {
      const r = listUniversitiesQuerySchema.parse({});
      expect(r.page).toBe(1);
      expect(r.pageSize).toBe(20);
    });
    it("coerces page and pageSize from strings", () => {
      const r = listUniversitiesQuerySchema.parse({ page: "2", pageSize: "10" });
      expect(r.page).toBe(2);
      expect(r.pageSize).toBe(10);
    });
  });

  describe("enums", () => {
    it("UNIVERSITY_STATUSES has 4 entries", () => {
      expect(UNIVERSITY_STATUSES.length).toBe(4);
    });
    it("UNIVERSITY_STATUSES uses 'terminated' (not 'former')", () => {
      expect(UNIVERSITY_STATUSES).toContain("terminated");
      expect(UNIVERSITY_STATUSES).not.toContain("former");
    });
    it("PARTNERSHIP_TYPES has 6 entries", () => {
      expect(PARTNERSHIP_TYPES.length).toBe(6);
    });
    it("PARTNERSHIP_TYPES includes internship, twinning, other (DB enum expansion in migration 14)", () => {
      expect(PARTNERSHIP_TYPES).toContain("internship");
      expect(PARTNERSHIP_TYPES).toContain("twinning");
      expect(PARTNERSHIP_TYPES).toContain("other");
    });
    it("PARTNERSHIP_STATUSES has 3 entries", () => {
      expect(PARTNERSHIP_STATUSES.length).toBe(3);
    });
  });
});
