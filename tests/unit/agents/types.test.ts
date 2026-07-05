/**
 * Unit tests for the agent types module.
 */
import { describe, it, expect, afterEach } from "vitest";
import {
  newAgentState,
  getCostCap,
  DEFAULT_COST_CAP_USD,
  ALL_SUB_AGENTS,
} from "@/lib/agents/types";

describe("agents/types / newAgentState", () => {
  it("initializes a fresh state with the configured cap", () => {
    const s = newAgentState({
      userId: "u1",
      threadId: "t1",
      sessionId: "s1",
      parentSessionId: null,
      userMessage: "hi",
    });
    expect(s.userId).toBe("u1");
    expect(s.threadId).toBe("t1");
    expect(s.sessionId).toBe("s1");
    expect(s.parentSessionId).toBeNull();
    expect(s.userMessage).toBe("hi");
    expect(s.costUsd).toBe(0);
    expect(s.tokenCountIn).toBe(0);
    expect(s.tokenCountOut).toBe(0);
    expect(s.costLimitReached).toBe(false);
    expect(s.interrupted).toBe(false);
    expect(s.error).toBeNull();
    expect(s.assistantMessage).toBeNull();
    expect(s.citations).toEqual([]);
    expect(s.toolCalls).toEqual([]);
    expect(s.messages).toEqual([]);
    expect(s.routing).toBeNull();
    expect(s.costCapUsd).toBe(DEFAULT_COST_CAP_USD);
  });

  it("honors the explicit costCapUsd override", () => {
    const s = newAgentState({
      userId: "u1",
      threadId: "t1",
      sessionId: "s1",
      parentSessionId: null,
      userMessage: "hi",
      costCapUsd: 0.5,
    });
    expect(s.costCapUsd).toBe(0.5);
  });

  it("records startedAt as an ISO timestamp", () => {
    const s = newAgentState({
      userId: "u1",
      threadId: "t1",
      sessionId: "s1",
      parentSessionId: null,
      userMessage: "hi",
    });
    expect(() => new Date(s.startedAt).toISOString()).not.toThrow();
  });
});

describe("agents/types / getCostCap", () => {
  const originalCap = process.env.AGENT_COST_CAP_USD;
  afterEach(() => {
    if (originalCap === undefined) delete process.env.AGENT_COST_CAP_USD;
    else process.env.AGENT_COST_CAP_USD = originalCap;
  });

  it("returns the default when no env var is set", () => {
    delete process.env.AGENT_COST_CAP_USD;
    expect(getCostCap()).toBe(DEFAULT_COST_CAP_USD);
  });

  it("parses a valid env var", () => {
    process.env.AGENT_COST_CAP_USD = "0.25";
    expect(getCostCap()).toBe(0.25);
  });

  it("falls back to the default for an unparseable value", () => {
    process.env.AGENT_COST_CAP_USD = "not-a-number";
    expect(getCostCap()).toBe(DEFAULT_COST_CAP_USD);
  });

  it("falls back to the default for a non-positive value", () => {
    process.env.AGENT_COST_CAP_USD = "0";
    expect(getCostCap()).toBe(DEFAULT_COST_CAP_USD);
  });
});

describe("agents/types / ALL_SUB_AGENTS", () => {
  it("contains the four documented sub-agents in order", () => {
    expect(ALL_SUB_AGENTS).toEqual(["matcher", "mentor", "researcher", "compliance"]);
  });
});
