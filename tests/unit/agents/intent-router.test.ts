/**
 * Unit tests for the intent router.
 */
import { describe, it, expect } from "vitest";
import {
  agentForIntent,
  classifyByKeywords,
  makeRoutingDecision,
  route,
  INTENT_TEST_QUERIES,
} from "@/lib/agents/intent-router";

describe("intent-router / agentForIntent", () => {
  it("maps find_opportunities -> researcher", () => {
    expect(agentForIntent("find_opportunities")).toBe("researcher");
  });
  it("maps track_application -> matcher", () => {
    expect(agentForIntent("track_application")).toBe("matcher");
  });
  it("maps ask_advice -> mentor", () => {
    expect(agentForIntent("ask_advice")).toBe("mentor");
  });
  it("maps research_topic -> researcher", () => {
    expect(agentForIntent("research_topic")).toBe("researcher");
  });
  it("maps compliance_question -> compliance", () => {
    expect(agentForIntent("compliance_question")).toBe("compliance");
  });
  it("maps greeting -> mentor", () => {
    expect(agentForIntent("greeting")).toBe("mentor");
  });
  it("maps fallback -> mentor", () => {
    expect(agentForIntent("fallback")).toBe("mentor");
  });
});

describe("intent-router / classifyByKeywords", () => {
  it("classifies an empty string as a greeting", () => {
    expect(classifyByKeywords("")).toBe("greeting");
  });

  it("classifies privacy/consent queries as compliance_question", () => {
    expect(classifyByKeywords("How do I withdraw my consent?")).toBe("compliance_question");
    expect(classifyByKeywords("Tell me about your privacy policy")).toBe("compliance_question");
    expect(classifyByKeywords("I want to delete my data")).toBe("compliance_question");
  });

  it("classifies application status queries as track_application", () => {
    expect(classifyByKeywords("What is the status of my application?")).toBe("track_application");
    expect(classifyByKeywords("Update my application status to withdrawn")).toBe("track_application");
    expect(classifyByKeywords("I got an offer from MIT")).toBe("track_application");
  });

  it("classifies opportunity discovery queries as find_opportunities", () => {
    expect(classifyByKeywords("Find me scholarships in Germany")).toBe("find_opportunities");
    expect(classifyByKeywords("Which US universities offer data science MS?")).toBe("find_opportunities");
    expect(classifyByKeywords("Show me opportunities under 10 LPA")).toBe("find_opportunities");
    expect(classifyByKeywords("Universities in Canada for masters")).toBe("find_opportunities");
  });

  it("classifies research questions as research_topic", () => {
    expect(classifyByKeywords("Tell me about studying in Germany")).toBe("research_topic");
    expect(classifyByKeywords("What is the visa process for the UK?")).toBe("research_topic");
  });

  it("classifies career advice as ask_advice", () => {
    expect(classifyByKeywords("Should I do MS in US or work in India?")).toBe("ask_advice");
    expect(classifyByKeywords("Help me plan my application timeline")).toBe("ask_advice");
  });

  it("classifies short greetings correctly", () => {
    expect(classifyByKeywords("hi")).toBe("greeting");
    expect(classifyByKeywords("Hello there")).toBe("greeting");
    expect(classifyByKeywords("Thanks!")).toBe("greeting");
  });

  it("falls back for unrecognized queries", () => {
    expect(classifyByKeywords("asdfasdfasdfasdfasdf")).toBe("fallback");
  });
});

describe("intent-router / makeRoutingDecision", () => {
  it("returns a routing decision with the agent for the intent", () => {
    const d = makeRoutingDecision("find_opportunities", "user wants to find programs");
    expect(d.intent).toBe("find_opportunities");
    expect(d.subAgent).toBe("researcher");
    expect(d.rationale).toBe("user wants to find programs");
    expect(typeof d.decidedAt).toBe("string");
  });
});

describe("intent-router / route", () => {
  it("routes a message using the keyword classifier by default", async () => {
    const r = await route("Find me MS in Germany");
    expect(r.intent).toBe("find_opportunities");
    expect(r.subAgent).toBe("researcher");
  });

  it("honors a custom classifier", async () => {
    const r = await route("hi", {
      classify: async () => ({ intent: "ask_advice", rationale: "custom" }),
    });
    expect(r.intent).toBe("ask_advice");
    expect(r.subAgent).toBe("mentor");
  });
});

describe("intent-router / INTENT_TEST_QUERIES (WP-10 deliverable: 5 intent-test queries)", () => {
  it("routes every intent-test query to the expected intent and sub-agent", async () => {
    for (const q of INTENT_TEST_QUERIES) {
      const r = await route(q.message);
      expect(r.intent, q.message).toBe(q.expectedIntent);
      expect(r.subAgent, q.message).toBe(q.expectedSubAgent);
    }
  });
});
