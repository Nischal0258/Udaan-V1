/**
 * Unit tests for src/lib/schemas/opportunity.ts.
 */
import { describe, it, expect } from "vitest";
import {
  createOpportunitySchema,
  updateOpportunitySchema,
  listOpportunitiesQuerySchema,
  createApplicationSchema,
  updateApplicationSchema,
  APPLICATION_STATUS_TRANSITIONS,
  OPPORTUNITY_TYPES,
  OPPORTUNITY_STATUSES,
  APPLICATION_STATUSES,
} from "@/lib/schemas/opportunity";

describe("opportunity schemas", () => {
  describe("createOpportunitySchema", () => {
    it("accepts a complete payload", () => {
      const r = createOpportunitySchema.safeParse({
        title: "MS CS at Stanford",
        type: "study",
        hostOrganization: "Stanford University",
        country: "US",
        description: "Two-year MS in Computer Science at Stanford.",
        deadline: "2027-01-15",
        costInr: 5000000,
        currency: "INR",
        applicationUrl: "https://example.com/apply",
        tags: ["cs", "stem"],
        status: "published",
      });
      expect(r.success).toBe(true);
    });
    it("rejects an unknown type", () => {
      const r = createOpportunitySchema.safeParse({
        title: "X",
        type: "magic",
        hostOrganization: "X",
        country: "US",
        description: "X",
      });
      expect(r.success).toBe(false);
    });
    it("rejects more than 20 tags", () => {
      const r = createOpportunitySchema.safeParse({
        title: "X",
        type: "study",
        hostOrganization: "X",
        country: "US",
        description: "X",
        tags: Array.from({ length: 21 }, (_, i) => `t${i}`),
      });
      expect(r.success).toBe(false);
    });
    it("defaults currency to INR", () => {
      const r = createOpportunitySchema.parse({
        title: "Test Program",
        type: "study",
        hostOrganization: "Test Uni",
        country: "US",
        description: "Test description",
      });
      expect(r.currency).toBe("INR");
    });
    it("rejects lowercase country code", () => {
      const r = createOpportunitySchema.safeParse({
        title: "Test Program",
        type: "study",
        hostOrganization: "Test Uni",
        country: "us",
        description: "Test description",
      });
      expect(r.success).toBe(false);
    });
    it("requires description", () => {
      const r = createOpportunitySchema.safeParse({
        title: "Test Program",
        type: "study",
        hostOrganization: "Test Uni",
        country: "US",
      });
      expect(r.success).toBe(false);
    });
    it("rejects an unknown status (e.g. 'open')", () => {
      const r = createOpportunitySchema.safeParse({
        title: "Test Program",
        type: "study",
        hostOrganization: "Test Uni",
        country: "US",
        description: "Test description",
        status: "open",
      });
      expect(r.success).toBe(false);
    });
  });

  describe("updateOpportunitySchema", () => {
    it("accepts a single-field patch", () => {
      const r = updateOpportunitySchema.safeParse({ status: "closed" });
      expect(r.success).toBe(true);
    });
  });

  describe("listOpportunitiesQuerySchema", () => {
    it("applies defaults", () => {
      const r = listOpportunitiesQuerySchema.parse({});
      expect(r.page).toBe(1);
      expect(r.pageSize).toBe(20);
      expect(r.sort).toBe("created_desc");
    });
    it("coerces page from string", () => {
      const r = listOpportunitiesQuerySchema.parse({ page: "3", pageSize: "5" });
      expect(r.page).toBe(3);
      expect(r.pageSize).toBe(5);
    });
    it("rejects an invalid deadlineBefore", () => {
      const r = listOpportunitiesQuerySchema.safeParse({ deadlineBefore: "01-01-2027" });
      expect(r.success).toBe(false);
    });
  });

  describe("application schemas", () => {
    it("createApplicationSchema defaults status to saved", () => {
      const r = createApplicationSchema.parse({
        opportunityId: "11111111-1111-1111-1111-111111111111",
      });
      expect(r.status).toBe("saved");
    });
    it("updateApplicationSchema accepts a single-field patch", () => {
      const r = updateApplicationSchema.safeParse({ status: "applied" });
      expect(r.success).toBe(true);
    });
  });

  describe("APPLICATION_STATUS_TRANSITIONS", () => {
    it("saved can go to applied or withdrawn", () => {
      expect(APPLICATION_STATUS_TRANSITIONS.saved).toEqual(["applied", "withdrawn"]);
    });
    it("applied can go to in_review, rejected, or withdrawn", () => {
      expect(APPLICATION_STATUS_TRANSITIONS.applied).toEqual([
        "in_review",
        "rejected",
        "withdrawn",
      ]);
    });
    it("rejected is terminal", () => {
      expect(APPLICATION_STATUS_TRANSITIONS.rejected).toEqual([]);
    });
    it("withdrawn is terminal", () => {
      expect(APPLICATION_STATUS_TRANSITIONS.withdrawn).toEqual([]);
    });
    it("offer can only go to withdrawn", () => {
      expect(APPLICATION_STATUS_TRANSITIONS.offer).toEqual(["withdrawn"]);
    });
  });

  describe("enums", () => {
    it("OPPORTUNITY_TYPES has 4 entries", () => {
      expect(OPPORTUNITY_TYPES.length).toBe(4);
    });
    it("OPPORTUNITY_STATUSES has 3 entries (draft, published, closed)", () => {
      expect(OPPORTUNITY_STATUSES.length).toBe(3);
      expect(OPPORTUNITY_STATUSES).toContain("published");
      expect(OPPORTUNITY_STATUSES).not.toContain("open");
      expect(OPPORTUNITY_STATUSES).not.toContain("archived");
    });
    it("APPLICATION_STATUSES has 7 entries", () => {
      expect(APPLICATION_STATUSES.length).toBe(7);
    });
  });
});
