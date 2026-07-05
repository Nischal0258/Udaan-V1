/**
 * Unit tests for the tool registry.
 *
 * The tool registry is the contract between sub-agents and the database.
 * Tests cover:
 *   - Input schemas reject malformed input
 *   - Each tool is allowed only for its declared sub-agents
 *   - The "all tools for an agent" filter returns the right subset
 */
import { describe, it, expect } from "vitest";
import {
  TOOL_REGISTRY,
  toolsForAgent,
  ALL_TOOL_NAMES,
  searchOpportunitiesInput,
  getOpportunityInput,
  saveOpportunityInput,
  updateApplicationStatusInput,
  lookupUniversitiesInput,
} from "@/lib/agents/tool-registry";

describe("tool-registry / input schemas", () => {
  it("searchOpportunitiesInput accepts a valid payload", () => {
    const r = searchOpportunitiesInput.parse({
      type: "study",
      country: "US",
      q: "data science",
      limit: 5,
    });
    expect(r.country).toBe("US");
    expect(r.limit).toBe(5);
  });

  it("searchOpportunitiesInput uppercases the country", () => {
    const r = searchOpportunitiesInput.parse({ country: "us" });
    expect(r.country).toBe("US");
  });

  it("searchOpportunitiesInput rejects a 3-letter country code", () => {
    expect(() => searchOpportunitiesInput.parse({ country: "USA" })).toThrow();
  });

  it("searchOpportunitiesInput rejects an unknown opportunity type", () => {
    expect(() => searchOpportunitiesInput.parse({ type: "phd" })).toThrow();
  });

  it("searchOpportunitiesInput defaults the limit to 5", () => {
    const r = searchOpportunitiesInput.parse({});
    expect(r.limit).toBe(5);
  });

  it("searchOpportunitiesInput caps the limit at 10", () => {
    expect(() => searchOpportunitiesInput.parse({ limit: 100 })).toThrow();
  });

  it("getOpportunityInput requires a UUID", () => {
    expect(() => getOpportunityInput.parse({ id: "not-a-uuid" })).toThrow();
    expect(() => getOpportunityInput.parse({ id: "123e4567-e89b-12d3-a456-426614174000" })).not.toThrow();
  });

  it("saveOpportunityInput requires both ids", () => {
    expect(() => saveOpportunityInput.parse({ studentId: "abc" })).toThrow();
  });

  it("updateApplicationStatusInput accepts valid status values", () => {
    for (const s of ["saved", "applied", "in_review", "interview", "offer", "rejected", "withdrawn"]) {
      const r = updateApplicationStatusInput.parse({
        studentId: "123e4567-e89b-12d3-a456-426614174000",
        applicationId: "123e4567-e89b-12d3-a456-426614174000",
        toStatus: s,
      });
      expect(r.toStatus).toBe(s);
    }
  });

  it("updateApplicationStatusInput rejects an unknown status", () => {
    expect(() =>
      updateApplicationStatusInput.parse({
        studentId: "123e4567-e89b-12d3-a456-426614174000",
        applicationId: "123e4567-e89b-12d3-a456-426614174000",
        toStatus: "exploded",
      }),
    ).toThrow();
  });

  it("lookupUniversitiesInput normalizes country to uppercase", () => {
    const r = lookupUniversitiesInput.parse({ country: "de" });
    expect(r.country).toBe("DE");
  });
});

describe("tool-registry / access control", () => {
  it("matcher can use search_opportunities", () => {
    const tools = toolsForAgent("matcher");
    expect(tools.find((t) => t.name === "search_opportunities")).toBeDefined();
  });

  it("compliance cannot use save_opportunity", () => {
    const tools = toolsForAgent("compliance");
    expect(tools.find((t) => t.name === "save_opportunity")).toBeUndefined();
  });

  it("mentor can use lookup_universities but not update_application_status only via matcher? — actually mentor can", () => {
    const tools = toolsForAgent("mentor");
    expect(tools.find((t) => t.name === "lookup_universities")).toBeDefined();
    expect(tools.find((t) => t.name === "update_application_status")).toBeDefined();
  });

  it("researcher cannot update_application_status", () => {
    const tools = toolsForAgent("researcher");
    expect(tools.find((t) => t.name === "update_application_status")).toBeUndefined();
  });

  it("every tool declares at least one allowed agent", () => {
    for (const t of Object.values(TOOL_REGISTRY)) {
      expect(t.allowedAgents.length).toBeGreaterThan(0);
    }
  });
});

describe("tool-registry / ALL_TOOL_NAMES", () => {
  it("exposes every tool in the registry", () => {
    expect(new Set(ALL_TOOL_NAMES)).toEqual(new Set(Object.keys(TOOL_REGISTRY)));
  });
});
