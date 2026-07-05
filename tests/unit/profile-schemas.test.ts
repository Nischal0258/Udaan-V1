/**
 * Unit tests for src/lib/schemas/profile.ts.
 */
import { describe, it, expect } from "vitest";
import {
  profileUpdateSchema,
  onboardingSchema,
  englishTestSchema,
  countryCodeSchema,
  ENGLISH_TEST_TYPES,
} from "@/lib/schemas/profile";

describe("profile schemas", () => {
  describe("countryCodeSchema", () => {
    it("accepts a 2-letter uppercase code", () => {
      expect(countryCodeSchema.safeParse("US").success).toBe(true);
      expect(countryCodeSchema.safeParse("UK").success).toBe(true);
    });
    it("rejects lowercase or wrong length", () => {
      expect(countryCodeSchema.safeParse("us").success).toBe(false);
      expect(countryCodeSchema.safeParse("USA").success).toBe(false);
      expect(countryCodeSchema.safeParse("U").success).toBe(false);
    });
  });

  describe("englishTestSchema", () => {
    it("accepts a full test object", () => {
      const r = englishTestSchema.safeParse({
        type: "IELTS",
        score: 7.5,
        date: "2025-04-12",
        expiry: "2027-04-12",
      });
      expect(r.success).toBe(true);
    });
    it("rejects a non-ISO date", () => {
      const r = englishTestSchema.safeParse({
        type: "IELTS",
        score: 7.5,
        date: "12-04-2025",
        expiry: "2027-04-12",
      });
      expect(r.success).toBe(false);
    });
    it("rejects a score out of range", () => {
      const r = englishTestSchema.safeParse({
        type: "IELTS",
        score: 150,
        date: "2025-04-12",
        expiry: "2027-04-12",
      });
      expect(r.success).toBe(false);
    });
  });

  describe("profileUpdateSchema", () => {
    it("accepts an empty object (no-op patch)", () => {
      const r = profileUpdateSchema.safeParse({});
      expect(r.success).toBe(true);
    });
    it("accepts a fully populated update", () => {
      const r = profileUpdateSchema.safeParse({
        targetCountries: ["US", "UK"],
        intendedProgramType: "masters",
        budgetInr: 1500000,
        currentEducationLevel: "B.Tech CSE, 3rd year",
        currentInstitution: "IIT Delhi",
        graduationYear: 2027,
        gpa: 8.4,
        englishTest: { type: "IELTS", score: 7.5, date: "2025-04-12", expiry: "2027-04-12" },
        workExperienceYears: 1,
        preferredIntake: "Fall 2027",
        bio: "hello",
        avatarUrl: "https://example.com/a.png",
      });
      expect(r.success).toBe(true);
    });
    it("rejects more than 20 target countries", () => {
      const r = profileUpdateSchema.safeParse({
        targetCountries: Array.from({ length: 21 }, () => "US"),
      });
      expect(r.success).toBe(false);
    });
    it("rejects a negative budget", () => {
      const r = profileUpdateSchema.safeParse({ budgetInr: -1 });
      expect(r.success).toBe(false);
    });
  });

  describe("onboardingSchema", () => {
    it("accepts a valid onboarding payload", () => {
      const r = onboardingSchema.safeParse({
        targetCountries: ["US", "DE"],
        intendedProgramType: "masters",
        budgetInr: 1500000,
        currentEducationLevel: "B.Tech CSE",
        currentInstitution: "IIT Delhi",
        graduationYear: 2027,
        gpa: 8.4,
        englishTest: null,
        preferredIntake: "Fall 2027",
      });
      expect(r.success).toBe(true);
    });
    it("requires at least one target country", () => {
      const r = onboardingSchema.safeParse({
        targetCountries: [],
        intendedProgramType: "masters",
        budgetInr: null,
        currentEducationLevel: "B.Tech",
        currentInstitution: "IIT",
        graduationYear: null,
        gpa: null,
        englishTest: null,
        preferredIntake: "Fall 2027",
      });
      expect(r.success).toBe(false);
    });
    it("requires a non-empty education level", () => {
      const r = onboardingSchema.safeParse({
        targetCountries: ["US"],
        intendedProgramType: "masters",
        budgetInr: null,
        currentEducationLevel: "",
        currentInstitution: "IIT",
        graduationYear: null,
        gpa: null,
        englishTest: null,
        preferredIntake: "Fall 2027",
      });
      expect(r.success).toBe(false);
    });
  });

  describe("ENGLISH_TEST_TYPES", () => {
    it("contains the documented test types", () => {
      expect(ENGLISH_TEST_TYPES).toEqual(["IELTS", "TOEFL", "PTE", "Duolingo", "other"]);
    });
  });
});
