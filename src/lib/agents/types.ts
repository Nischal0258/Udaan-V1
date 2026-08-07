/**
 * Shared types for the multi-agent system.
 *
 * The supervisor and the four sub-agents (Matcher, Mentor, Opportunity
 * Researcher, Compliance Guard) all share an `AgentState` annotation that
 * flows through the LangGraph StateGraph.
 *
 * Cost accounting is per-session. Each LLM call reports input + output
 * tokens to the cost tracker, which enforces a hard cap (`AGENT_COST_CAP_USD`
 * env var, default 0.10). The cap is checked BEFORE every LLM call, never
 * after — once a session has spent 80% of the cap the agent returns a
 * "approaching limit" warning to the user.
 */
import type { AgentMessage } from "@/lib/db.types";

/** All sub-agents the supervisor can route to. */
export type SubAgentId = 
  | "matcher" 
  | "mentor" 
  | "researcher" 
  | "compliance"
  | "onboarding"
  | "navigator"
  | "documents";

export const ALL_SUB_AGENTS: readonly SubAgentId[] = [
  "matcher",
  "mentor",
  "researcher",
  "compliance",
  "onboarding",
  "navigator",
  "documents",
] as const;

/** The user's detected intent — what the supervisor decided they want. */
export type Intent =
  | "find_opportunities"
  | "track_application"
  | "ask_advice"
  | "research_topic"
  | "compliance_question"
  | "greeting"
  | "fallback";

/** Tool-calling signature inside a sub-agent's message. */
export interface ToolCallRecord {
  tool: string;
  args: Record<string, unknown>;
  result?: unknown;
  error?: string;
  startedAt: string;
  endedAt?: string;
  durationMs?: number;
}

/**
 * The supervisor's routing decision for a given user message.
 * Held in state so a single thread can be re-routed on follow-up.
 */
export interface RoutingDecision {
  intent: Intent;
  subAgent: SubAgentId;
  rationale: string;
  decidedAt: string;
}

/**
 * The full state of an agent session. This is the state annotation
 * threaded through the LangGraph StateGraph.
 *
 * Fields are read/write for the supervisor; sub-agents may append to
 * `messages` and `toolCalls`, and update `costUsd` / `tokenCountIn` /
 * `tokenCountOut` after each LLM call.
 */
export interface AgentState {
  // Identity
  userId: string;
  threadId: string;
  sessionId: string;
  parentSessionId: string | null;

  // Conversation
  userMessage: string;
  messages: AgentMessage[];
  toolCalls: ToolCallRecord[];

  // Routing
  routing: RoutingDecision | null;

  // Cost / usage
  costUsd: number;
  tokenCountIn: number;
  tokenCountOut: number;
  costCapUsd: number;
  costLimitReached: boolean;

  // Result
  assistantMessage: string | null;
  citations: Citation[];
  interrupted: boolean;
  interruptedReason: string | null;
  error: string | null;

  // Metadata
  startedAt: string;
  endedAt: string | null;
  metadata: Record<string, unknown>;
}

/** A citation link back to a source (opportunity, university, document). */
export interface Citation {
  kind: "opportunity" | "university" | "document" | "external";
  id: string;
  label: string;
  href: string;
  excerpt?: string;
  similarity?: number;
}

/** Default per-session cost cap in USD. Overridable via env. */
export const DEFAULT_COST_CAP_USD = 0.1;

/** Approximate token cost rates (USD per 1k tokens) for Gemini 2.5 Flash. */
export const GEMINI_FLASH_RATES = {
  inputPer1k: 0.000075,
  outputPer1k: 0.0003,
} as const;

/** Approximate token cost rates (USD per 1k tokens) for Gemini 2.5 Pro. */
export const GEMINI_PRO_RATES = {
  inputPer1k: 0.00125,
  outputPer1k: 0.005,
} as const;

/** Read the configured cost cap from the environment. */
export function getCostCap(): number {
  const raw = process.env.AGENT_COST_CAP_USD;
  if (!raw) return DEFAULT_COST_CAP_USD;
  const parsed = Number.parseFloat(raw);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return DEFAULT_COST_CAP_USD;
}

/** Initial state for a new agent session. */
export function newAgentState(input: {
  userId: string;
  threadId: string;
  sessionId: string;
  parentSessionId: string | null;
  userMessage: string;
  costCapUsd?: number;
}): AgentState {
  return {
    userId: input.userId,
    threadId: input.threadId,
    sessionId: input.sessionId,
    parentSessionId: input.parentSessionId,
    userMessage: input.userMessage,
    messages: [],
    toolCalls: [],
    routing: null,
    costUsd: 0,
    tokenCountIn: 0,
    tokenCountOut: 0,
    costCapUsd: input.costCapUsd ?? getCostCap(),
    costLimitReached: false,
    assistantMessage: null,
    citations: [],
    interrupted: false,
    interruptedReason: null,
    error: null,
    startedAt: new Date().toISOString(),
    endedAt: null,
    metadata: {},
  };
}
