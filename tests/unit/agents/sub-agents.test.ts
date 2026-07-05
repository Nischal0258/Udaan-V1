/**
 * Unit tests for the sub-agents.
 *
 * Each sub-agent is tested with a custom invoke function so we never hit
 * the LLM. The tests verify:
 *   - The sub-agent returns a SubAgentResult with the expected shape
 *   - The tool-call path is exercised (LLM requests a tool, sub-agent
 *     executes it, returns the result)
 *   - Tool permission is enforced (e.g., compliance cannot save_opportunity)
 *   - The cost tracker is updated after each LLM call
 */
import { describe, it, expect, vi } from "vitest";

// Mock the tool-registry so we don't hit Supabase from unit tests.
vi.mock("@/lib/agents/tool-registry", async () => {
  const actual = await vi.importActual<typeof import("@/lib/agents/tool-registry")>(
    "@/lib/agents/tool-registry",
  );
  return {
    ...actual,
    TOOL_REGISTRY: {
      search_opportunities: {
        name: "search_opportunities",
        description: "mocked search",
        schema: actual.searchOpportunitiesInput,
        allowedAgents: ["matcher", "mentor", "researcher"],
        execute: vi.fn(async () => ({
          ok: true,
          data: {
            opportunities: [
              { id: "opp-1", title: "MS Data Science at MIT" },
              { id: "opp-2", title: "MS CS at Stanford" },
            ],
            total: 2,
          },
        })),
      },
      get_opportunity: {
        name: "get_opportunity",
        description: "mocked get",
        schema: actual.getOpportunityInput,
        allowedAgents: ["matcher", "mentor", "researcher", "compliance"],
        execute: vi.fn(async () => ({ ok: true, data: { opportunity: { id: "opp-1" } } })),
      },
      save_opportunity: {
        name: "save_opportunity",
        description: "mocked save",
        schema: actual.saveOpportunityInput,
        allowedAgents: ["matcher", "mentor"],
        execute: vi.fn(async () => ({
          ok: true,
          data: {
            application: {
              id: "app-1",
              status: "saved",
              opportunity_id: "opp-1",
              created_at: new Date().toISOString(),
            },
            isNew: true,
          },
        })),
      },
      list_my_applications: {
        name: "list_my_applications",
        description: "mocked list",
        schema: actual.listMyApplicationsInput,
        allowedAgents: ["matcher", "mentor", "compliance"],
        execute: vi.fn(async () => ({ ok: true, data: { applications: [] } })),
      },
      update_application_status: {
        name: "update_application_status",
        description: "mocked update",
        schema: actual.updateApplicationStatusInput,
        allowedAgents: ["matcher", "mentor"],
        execute: vi.fn(async () => ({
          ok: true,
          data: { application: { id: "app-1", status: "applied" } },
        })),
      },
      get_my_profile: {
        name: "get_my_profile",
        description: "mocked profile",
        schema: actual.getMyProfileInput,
        allowedAgents: ["matcher", "mentor", "researcher", "compliance"],
        execute: vi.fn(async () => ({
          ok: true,
          data: { profile: null, onboardingCompleted: false },
        })),
      },
      lookup_universities: {
        name: "lookup_universities",
        description: "mocked lookup",
        schema: actual.lookupUniversitiesInput,
        allowedAgents: ["mentor", "researcher", "compliance"],
        execute: vi.fn(async () => ({ ok: true, data: { universities: [] } })),
      },
    },
  };
});

import {
  runMentor,
  runMatcher,
  runOpportunityResearcher,
  runComplianceGuard,
  type SubAgentContext,
} from "@/lib/agents/sub-agents";
import { createCostTracker } from "@/lib/agents/cost-tracker";
import { newAgentState, type AgentState } from "@/lib/agents/types";

function makeContext(opts: {
  invoke?: SubAgentContext["invoke"];
  modelOverride?: SubAgentContext["modelOverride"];
  costCapUsd?: number;
  message?: string;
  loadMemory?: SubAgentContext["loadMemory"];
  retrieveRag?: SubAgentContext["retrieveRag"];
}): SubAgentContext {
  const state: AgentState = newAgentState({
    userId: "00000000-0000-0000-0000-000000000001",
    threadId: "t",
    sessionId: "s",
    parentSessionId: null,
    userMessage: opts.message ?? "hi",
    costCapUsd: opts.costCapUsd ?? 0.1,
  });
  return {
    state,
    costTracker: createCostTracker(opts.costCapUsd ?? 0.1),
    modelOverride: opts.modelOverride,
    invoke: opts.invoke,
    loadMemory: opts.loadMemory ?? noopMemory,
    retrieveRag: opts.retrieveRag ?? noopRag,
  };
}

// Default no-op memory + RAG mocks so sub-agent tests don't hit the DB.
const noopMemory = async () => ({
  userId: "x",
  preferredCountries: [],
  preferredBudgetLpa: null,
  preferredProgramTypes: [],
  careerGoal: null,
  constraints: [],
  lastQuery: null,
});
const noopRag = async () => ({
  query: "x",
  queryEmbedding: null,
  hits: [],
  filters: {},
  retrievalMs: 0,
  strategy: "semantic" as const,
});

describe("sub-agents / runMentor", () => {
  it("returns a final message and records cost", async () => {
    const ctx = makeContext({
      invoke: async () => ({
        text: "Hello, I am your mentor.",
        inputTokens: 10,
        outputTokens: 5,
        toolCalls: [],
      }),
    });
    const r = await runMentor(ctx);
    expect(r.message).toBe("Hello, I am your mentor.");
    expect(r.error).toBeNull();
    expect(r.interrupted).toBe(false);
    expect(ctx.costTracker.costUsd).toBeGreaterThan(0);
    expect(ctx.costTracker.tokenCountIn).toBe(10);
    expect(ctx.costTracker.tokenCountOut).toBe(5);
  });

  it("executes a tool call when the LLM requests one and surfaces the result", async () => {
    let callCount = 0;
    const ctx = makeContext({
      invoke: async () => {
        callCount += 1;
        if (callCount === 1) {
          return {
            text: "",
            inputTokens: 10,
            outputTokens: 5,
            toolCalls: [
              {
                name: "search_opportunities",
                args: { type: "study", limit: 3 },
              },
            ],
          };
        }
        return {
          text: "Here are 3 programs.",
          inputTokens: 5,
          outputTokens: 3,
          toolCalls: [],
        };
      },
    });
    const r = await runMentor(ctx);
    expect(r.message).toBe("Here are 3 programs.");
    expect(r.toolCalls.length).toBe(1);
    expect(r.toolCalls[0].tool).toBe("search_opportunities");
    // The tool should have been executed (no error recorded).
    expect(r.toolCalls[0].error).toBeUndefined();
  });

  it("rejects a tool the agent is not allowed to use", async () => {
    // To test the "not allowed" path we need to call a tool a researcher
    // cannot use. Mentor's allowed tools include save_opportunity, so
    // we test the boundary via a different agent.
    void runMentor;
    const r2 = await runOpportunityResearcher(
      makeContext({
        message: "save something",
        invoke: async () => ({
          text: "",
          inputTokens: 10,
          outputTokens: 5,
          toolCalls: [
            { name: "save_opportunity", args: { studentId: "x", opportunityId: "y" } },
          ],
        }),
      }),
    );
    // Researcher is NOT allowed to use save_opportunity; the sub-agent
    // should reject the call. The tool call record is pushed even when
    // rejected, so the caller can see what was attempted.
    expect(r2.error).toContain("tool_not_allowed");
    expect(r2.toolCalls.length).toBe(1);
    expect(r2.toolCalls[0].tool).toBe("save_opportunity");
    expect(r2.toolCalls[0].error).toContain("tool_not_allowed");
  });

  it("rejects a malformed tool call with a validation error", async () => {
    const ctx = makeContext({
      invoke: async () => ({
        text: "",
        inputTokens: 10,
        outputTokens: 5,
        toolCalls: [
          { name: "search_opportunities", args: { limit: 999 } }, // > 10
        ],
      }),
    });
    const r = await runMentor(ctx);
    expect(r.toolCalls[0].error).toContain("validation_failed");
  });
});

describe("sub-agents / runMatcher", () => {
  it("runs and returns a final message", async () => {
    const ctx = makeContext({
      invoke: async () => ({
        text: "Tracker updated.",
        inputTokens: 1,
        outputTokens: 1,
        toolCalls: [],
      }),
    });
    const r = await runMatcher(ctx);
    expect(r.message).toBe("Tracker updated.");
  });
});

describe("sub-agents / runOpportunityResearcher", () => {
  it("runs and returns a final message", async () => {
    const ctx = makeContext({
      invoke: async () => ({
        text: "Found 5 programs.",
        inputTokens: 1,
        outputTokens: 1,
        toolCalls: [],
      }),
    });
    const r = await runOpportunityResearcher(ctx);
    expect(r.message).toBe("Found 5 programs.");
  });
});

describe("sub-agents / runComplianceGuard", () => {
  it("runs and returns a final message", async () => {
    const ctx = makeContext({
      invoke: async () => ({
        text: "You can withdraw consent from /settings.",
        inputTokens: 1,
        outputTokens: 1,
        toolCalls: [],
      }),
    });
    const r = await runComplianceGuard(ctx);
    expect(r.message).toBe("You can withdraw consent from /settings.");
  });
});

describe("sub-agents / cost-cap behaviour", () => {
  it("interrupts the run when the cap has already been reached", async () => {
    const ctx = makeContext({
      costCapUsd: 0.0001,
      invoke: async () => ({
        text: "ignored",
        inputTokens: 10000,
        outputTokens: 10000,
        toolCalls: [],
      }),
    });
    // Pre-fill the tracker to the cap.
    ctx.costTracker.costUsd = ctx.costTracker.capUsd;
    ctx.costTracker.limitReached = true;
    const r = await runMentor(ctx);
    expect(r.interrupted).toBe(true);
    expect(r.interruptedReason).toBe("cost_cap_reached");
  });
});

describe("sub-agents / RAG integration (WP-11 deliverable)", () => {
  it("Researcher surfaces 3 grounded opportunity citations from the RAG context", async () => {
    const ctx = makeContext({
      message: "Which US universities offer data science MS for 12 LPA budget?",
      retrieveRag: async () => ({
        query: "Which US universities offer data science MS for 12 LPA budget?",
        queryEmbedding: null,
        hits: [
          {
            id: "o-1",
            title: "MS Data Science at Stanford",
            shortSummary: "2-year MS, ~60k/yr",
            hostOrganization: "Stanford University",
            country: "US",
            type: "study",
            deadline: "2026-12-01",
            similarity: 0.91,
            source: "semantic",
          },
          {
            id: "o-2",
            title: "MS Data Science at MIT",
            shortSummary: "1.5-year MS, ~58k/yr",
            hostOrganization: "MIT",
            country: "US",
            type: "study",
            deadline: "2026-11-15",
            similarity: 0.88,
            source: "semantic",
          },
          {
            id: "o-3",
            title: "MS in Analytics at USF",
            shortSummary: "10-month MS, ~40k",
            hostOrganization: "University of San Francisco",
            country: "US",
            type: "study",
            deadline: "2026-10-30",
            similarity: 0.78,
            source: "semantic",
          },
        ],
        filters: { country: "US" },
        retrievalMs: 25,
        strategy: "semantic",
      }),
      invoke: async () => ({
        text: "Here are 3 grounded MS Data Science programs in the US within 12 LPA:",
        inputTokens: 10,
        outputTokens: 5,
        toolCalls: [],
      }),
    });
    const r = await runOpportunityResearcher(ctx);
    expect(r.citations.length).toBe(3);
    expect(r.citations.every((c: { kind: string }) => c.kind === "opportunity")).toBe(true);
    expect(r.citations.map((c: { id: string }) => c.id).sort()).toEqual(["o-1", "o-2", "o-3"]);
    // Every citation must link to the public opportunity detail page.
    for (const c of r.citations) {
      expect(c.href).toMatch(/^\/opportunities\//);
    }
  });

  it("Mentor also retrieves RAG context and surfaces citations", async () => {
    const ctx = makeContext({
      message: "What US MS Data Science programs fit a 12 LPA budget?",
      retrieveRag: async () => ({
        query: "What US MS Data Science programs fit a 12 LPA budget?",
        queryEmbedding: null,
        hits: [
          {
            id: "o-1",
            title: "MS Data Science at Stanford",
            shortSummary: "summary",
            hostOrganization: "Stanford",
            country: "US",
            type: "study",
            deadline: null,
            similarity: 0.9,
            source: "semantic",
          },
          {
            id: "o-2",
            title: "MS CS at MIT",
            shortSummary: "summary",
            hostOrganization: "MIT",
            country: "US",
            type: "study",
            deadline: null,
            similarity: 0.85,
            source: "semantic",
          },
          {
            id: "o-3",
            title: "MS Analytics at CMU",
            shortSummary: "summary",
            hostOrganization: "CMU",
            country: "US",
            type: "study",
            deadline: null,
            similarity: 0.82,
            source: "semantic",
          },
        ],
        filters: { country: "US" },
        retrievalMs: 18,
        strategy: "semantic",
      }),
      invoke: async () => ({
        text: "Here are 3 grounded results.",
        inputTokens: 10,
        outputTokens: 5,
        toolCalls: [],
      }),
    });
    const r = await runMentor(ctx);
    expect(r.citations.length).toBeGreaterThanOrEqual(3);
  });

  it("Compliance Guard does NOT call RAG (privacy/policy questions don't need opportunity retrieval)", async () => {
    let ragCalled = false;
    const ctx = makeContext({
      message: "How do I withdraw my consent?",
      retrieveRag: async () => {
        ragCalled = true;
        return {
          query: "x",
          queryEmbedding: null,
          hits: [],
          filters: {},
          retrievalMs: 0,
          strategy: "semantic" as const,
        };
      },
      invoke: async () => ({
        text: "Visit /settings/privacy.",
        inputTokens: 1,
        outputTokens: 1,
        toolCalls: [],
      }),
    });
    const r = await runComplianceGuard(ctx);
    expect(ragCalled).toBe(false);
    expect(r.citations.length).toBe(0);
  });

  it("does not fail the turn when RAG retrieval throws", async () => {
    const ctx = makeContext({
      retrieveRag: async () => {
        throw new Error("RAG backend down");
      },
      invoke: async () => ({
        text: "I can still answer with general knowledge.",
        inputTokens: 10,
        outputTokens: 5,
        toolCalls: [],
      }),
    });
    const r = await runMentor(ctx);
    expect(r.message).toContain("general knowledge");
    expect(r.error).toBeNull();
  });

  it("includes the memory snapshot in the system prompt", async () => {
    let capturedPrompt = "";
    const ctx = makeContext({
      message: "What should I do next?",
      loadMemory: async () => ({
        userId: "u-1",
        preferredCountries: ["US", "DE"],
        preferredBudgetLpa: 12,
        preferredProgramTypes: ["masters"],
        careerGoal: "Data scientist",
        constraints: ["No UK"],
        lastQuery: null,
      }),
      invoke: async (systemPrompt) => {
        capturedPrompt = systemPrompt;
        return {
          text: "Based on your profile, ...",
          inputTokens: 10,
          outputTokens: 5,
          toolCalls: [],
        };
      },
    });
    await runMentor(ctx);
    expect(capturedPrompt).toContain("Preferred countries: US, DE");
    expect(capturedPrompt).toContain("Preferred budget: 12 LPA");
    expect(capturedPrompt).toContain("Career goal: Data scientist");
    expect(capturedPrompt).toContain("Constraints: No UK");
  });
});
