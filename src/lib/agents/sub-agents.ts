/**
 * Sub-agents.
 *
 * Each sub-agent exports a `run(input)` function that:
 *   1. Loads the user's memory snapshot (preferences, goals, constraints).
 *   2. For the discovery / advice sub-agents (Researcher, Mentor), retrieves
 *      RAG context over the opportunity database (semantic + lexical fallback).
 *   3. Builds the system prompt with the RAG context block + memory summary.
 *   4. Calls the LLM (with tools bound for the ones it can use).
 *   5. Executes any tool calls the LLM requests.
 *   6. Returns a normalized `SubAgentResult` with assistant text + citations
 *      sourced from BOTH the RAG hits and any tool results.
 *
 * The sub-agents do NOT call other sub-agents. Cross-agent collaboration
 * is the supervisor's job. The supervisor hands a tool-augmented LLM to
 * the sub-agent, and the sub-agent returns a final message.
 *
 * All sub-agents share the same cost-tracker (passed in `ctx`).
 */
import { getDefaultModel, getProModel } from "@/lib/llm";
import { TOOL_REGISTRY, toolsForAgent } from "./tool-registry";
import {
  recordCost,
  type CostTrackerState,
  type ModelKind,
} from "./cost-tracker";
import {
  retrieveContext,
  hitsToCitations,
  buildContextBlock,
  type RagContext,
  type RagFilters,
  type RetrieveOptions,
} from "./rag";
import { loadMemorySnapshot, emptyMemorySnapshot, type MemorySnapshot } from "./memory";
import type { AgentState, Citation, SubAgentId, ToolCallRecord } from "./types";

// =====================================================================
// Shared types
// =====================================================================

export interface SubAgentContext {
  state: AgentState;
  costTracker: CostTrackerState;
  /** Override the model selection (used by tests). */
  modelOverride?: ModelKind;
  /** Override the model invocation function (used by tests). */
  invoke?: (systemPrompt: string, userMessage: string, toolNames: SubAgentId[]) => Promise<{
    text: string;
    inputTokens: number;
    outputTokens: number;
    toolCalls: Array<{ name: string; args: Record<string, unknown> }>;
  }>;
  /** Override memory loading (used by tests). */
  loadMemory?: (userId: string) => Promise<MemorySnapshot>;
  /** Override RAG retrieval (used by tests). The signature mirrors
   *  `retrieveContext` so the default path and the override have the
   *  same call shape. */
  retrieveRag?: (query: string, filters: RagFilters, opts: RetrieveOptions) => Promise<RagContext>;
}

// =====================================================================
// Default LLM invocation (production)
// =====================================================================

/**
 * Bind the tools the agent can use, call the LLM, return the response
 * metadata. The actual tool execution happens after the LLM responds
 * in the supervisor's run loop.
 */
async function defaultInvoke(
  systemPrompt: string,
  userMessage: string,
  agent: SubAgentId,
  model: ModelKind,
): Promise<{
  text: string;
  inputTokens: number;
  outputTokens: number;
  toolCalls: Array<{ name: string; args: Record<string, unknown> }>;
}> {
  const tools = toolsForAgent(agent);
  const modelInstance = model === "pro" ? getProModel() : getDefaultModel();

  // We use a structured tool-call approach: instruct the model via the
  // system prompt to respond in JSON. This is the v1 "tools via prompt"
  // approach; a future enhancement can swap to `bindTools` once we are
  // confident in the Gemini tool-calling reliability.
  const toolsList = tools
    .map((t) => `- ${t.name}(${describeSchema(t.schema)}): ${t.description}`)
    .join("\n");
  const fullSystemPrompt = `${systemPrompt}\n\n# Tools available to you\n${toolsList}\n\n# Response format\nRespond as JSON with one of two shapes:\n1. {"action":"final","text":"...","citations":[{"kind":"...","id":"...","label":"...","href":"..."}]}\n2. {"action":"tool","name":"<toolName>","args":{...}}\nWhen you have enough information, return action=final.`;

  const result = await modelInstance.invoke([
    { role: "system", content: fullSystemPrompt },
    { role: "user", content: userMessage },
  ]);

  const raw = (result.content as string) ?? "";
  const parsed = tryParseJsonAction(raw);
  return {
    text: parsed?.kind === "final" ? parsed.text : raw,
    inputTokens: estimateTokensFromText(systemPrompt) + estimateTokensFromText(userMessage),
    outputTokens: estimateTokensFromText(raw),
    toolCalls:
      parsed?.kind === "tool"
        ? [{ name: parsed.name, args: parsed.args }]
        : [],
  };
}

function describeSchema(schema: { description?: string; _def?: unknown }): string {
  return schema?.description ?? "args";
}

interface ParsedAction {
  kind: "final";
  text: string;
  citations: Citation[];
}
interface ParsedToolAction {
  kind: "tool";
  name: string;
  args: Record<string, unknown>;
}
type ParsedJson = ParsedAction | ParsedToolAction | null;

function tryParseJsonAction(raw: string): ParsedJson {
  // Be lenient: extract a JSON object from a possibly noisy response.
  const trimmed = raw.trim();
  const candidates: string[] = [trimmed];
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }
  for (const c of candidates) {
    try {
      const obj = JSON.parse(c) as Record<string, unknown>;
      if (obj.action === "final" && typeof obj.text === "string") {
        const citations = Array.isArray(obj.citations)
          ? (obj.citations as Citation[]).filter(isCitation)
          : [];
        return { kind: "final", text: obj.text, citations };
      }
      if (obj.action === "tool" && typeof obj.name === "string") {
        return { kind: "tool", name: obj.name, args: (obj.args ?? {}) as Record<string, unknown> };
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

function isCitation(c: unknown): c is Citation {
  return (
    typeof c === "object" &&
    c !== null &&
    typeof (c as Citation).id === "string" &&
    typeof (c as Citation).label === "string" &&
    typeof (c as Citation).href === "string" &&
    ["opportunity", "university", "document", "external"].includes((c as Citation).kind)
  );
}

/**
 * Token estimator. We don't need exact counts for cost accounting —
 * a 1-token ~= 4-char heuristic is accurate enough for the cost cap
 * to do its job (an over-estimate is safer than an under-estimate).
 */
function estimateTokensFromText(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

// =====================================================================
// Sub-agent result type (exported)
// =====================================================================

/** The normalized result returned by every sub-agent. */
export interface SubAgentResult {
  /** Final assistant text surfaced to the user. */
  message: string;
  /** Citations to opportunities, universities, or documents. */
  citations: Citation[];
  /** All tool calls the sub-agent executed during this turn. */
  toolCalls: ToolCallRecord[];
  /** True if the run was interrupted before producing a final response. */
  interrupted: boolean;
  /** Why the run was interrupted (e.g. "cost_cap_reached"). */
  interruptedReason: string | null;
  /** Soft error from the run (tool failure, validation rejection). */
  error: string | null;
}

// =====================================================================
// Memory + RAG helpers
// =====================================================================

/** Compose a textual summary of the memory snapshot for the system prompt. */
function memorySummary(memory: MemorySnapshot): string {
  const lines: string[] = [];
  if (memory.preferredCountries.length) {
    lines.push(`Preferred countries: ${memory.preferredCountries.join(", ")}`);
  }
  if (memory.preferredBudgetLpa !== null) {
    lines.push(`Preferred budget: ${memory.preferredBudgetLpa} LPA`);
  }
  if (memory.preferredProgramTypes.length) {
    lines.push(`Preferred program types: ${memory.preferredProgramTypes.join(", ")}`);
  }
  if (memory.careerGoal) {
    lines.push(`Career goal: ${memory.careerGoal}`);
  }
  if (memory.constraints.length) {
    lines.push(`Constraints: ${memory.constraints.join("; ")}`);
  }
  if (!lines.length) return "(no long-term memory yet)";
  return lines.join("\n");
}

/**
 * Build the RAG-augmented system prompt. The pre-LLM message is:
 *   <agent-specific system prompt>
 *   + Memory summary
 *   + Retrieved context (fenced block)
 *   + Tools list
 *   + Response format instructions
 */
function buildRagAugmentedSystemPrompt(
  baseSystemPrompt: string,
  memory: MemorySnapshot,
  ragContext: RagContext | null,
): string {
  const memoryBlock = `# Student profile (long-term memory)\n${memorySummary(memory)}`;
  const contextBlock = ragContext
    ? `# Retrieved opportunities (RAG)\n${buildContextBlock(ragContext)}`
    : "# Retrieved opportunities (RAG)\n(none retrieved)";
  return `${baseSystemPrompt}\n\n${memoryBlock}\n\n${contextBlock}`;
}

// =====================================================================
// Shared run loop
// =====================================================================

/** Sub-agents that should retrieve RAG context before invoking the LLM. */
const RAG_AGENTS: ReadonlySet<SubAgentId> = new Set<SubAgentId>([
  "researcher",
  "mentor",
]);

/**
 * Generic sub-agent runner. Sub-agents provide their system prompt and
 * the allowed sub-agent id; the runner handles:
 *   - Memory loading
 *   - RAG retrieval (for the agents that need it)
 *   - LLM invocation
 *   - Tool execution (if the LLM requests a tool)
 *   - Cost accounting
 *   - Returning a normalized result
 *
 * Maximum iterations: 3. After that the runner returns whatever the
 * LLM has produced, even if it didn't reach a `final` action.
 */
export async function runSubAgent(
  agent: SubAgentId,
  systemPrompt: string,
  ctx: SubAgentContext,
): Promise<SubAgentResult> {
  const modelKind: ModelKind = ctx.modelOverride ?? "flash";
  const maxIterations = 3;
  const toolCalls: ToolCallRecord[] = [];
  const citations: Citation[] = [];
  let lastText = "";
  let interrupted = false;
  let interruptedReason: string | null = null;
  let error: string | null = null;

  // 1) Load the user's long-term memory snapshot (cheap; one indexed read).
  const loadMem = ctx.loadMemory ?? loadMemorySnapshot;
  const memory: MemorySnapshot = await loadMem(ctx.state.userId).catch(
    () => emptyMemorySnapshot(ctx.state.userId),
  );

  // 2) Retrieve RAG context for the agents that need it.
  let ragContext: RagContext | null = null;
  if (RAG_AGENTS.has(agent)) {
    const retrieve = ctx.retrieveRag ?? retrieveContext;
    try {
      ragContext = await retrieve(
        ctx.state.userMessage,
        {},
        {
          userId: ctx.state.userId,
          sessionId: ctx.state.sessionId,
          memory,
        },
      );
      // Convert RAG hits to citations so the UI surfaces them.
      for (const c of hitsToCitations(ragContext.hits)) {
        citations.push(c);
      }
    } catch (e) {
      // Don't fail the turn on a RAG error — the LLM can still answer.
      // eslint-disable-next-line no-console
      console.error("[sub-agents] RAG retrieval failed:", e);
    }
  }

  // 3) Build the augmented system prompt (memory + RAG + base).
  const augmentedSystemPrompt = buildRagAugmentedSystemPrompt(systemPrompt, memory, ragContext);

  let userMessage = ctx.state.userMessage;

  for (let iter = 0; iter < maxIterations; iter++) {
    if (ctx.costTracker.limitReached) {
      interrupted = true;
      interruptedReason = "cost_cap_reached";
      break;
    }

    const response = ctx.invoke
      ? await ctx.invoke(augmentedSystemPrompt, userMessage, [agent])
      : await defaultInvoke(augmentedSystemPrompt, userMessage, agent, modelKind);

    recordCost(ctx.costTracker, agent, {
      inputTokens: response.inputTokens,
      outputTokens: response.outputTokens,
      model: modelKind,
    });

    if (response.toolCalls.length === 0) {
      lastText = response.text;
      break;
    }

    // Execute the first tool call (we don't loop over multiple tool calls in v1).
    const tc = response.toolCalls[0];
    const descriptor = TOOL_REGISTRY[tc.name as keyof typeof TOOL_REGISTRY];
    if (!descriptor) {
      error = `unknown_tool:${tc.name}`;
      lastText = response.text || "I tried to use a tool that doesn't exist.";
      break;
    }
    const allowedAgents = descriptor.allowedAgents as readonly SubAgentId[];
    if (!allowedAgents.includes(agent)) {
      const rejectionError = `tool_not_allowed:${tc.name}:${agent}`;
      error = rejectionError;
      lastText = "I'm not allowed to use that tool.";
      toolCalls.push({
        tool: tc.name,
        args: tc.args,
        error: rejectionError,
        startedAt: new Date().toISOString(),
        endedAt: new Date().toISOString(),
      });
      break;
    }
    const parsed = descriptor.schema.safeParse(tc.args);
    if (!parsed.success) {
      const record: ToolCallRecord = {
        tool: tc.name,
        args: tc.args,
        error: `validation_failed:${parsed.error.issues.map((i) => i.message).join(",")}`,
        startedAt: new Date().toISOString(),
        endedAt: new Date().toISOString(),
      };
      toolCalls.push(record);
      lastText = "I had trouble formatting the request. Let me try differently.";
      break;
    }
    const startedAt = new Date().toISOString();
    const toolResult = await descriptor.execute(parsed.data as never, { studentId: ctx.state.userId });
    const endedAt = new Date().toISOString();
    const record: ToolCallRecord = {
      tool: tc.name,
      args: tc.args,
      result: toolResult,
      error: toolResult.ok ? undefined : toolResult.error,
      startedAt,
      endedAt,
      durationMs: Date.parse(endedAt) - Date.parse(startedAt),
    };
    toolCalls.push(record);

    // If the tool returned a citation, surface it.
    if (toolResult.ok && toolResult.data && typeof toolResult.data === "object") {
      const data = toolResult.data as unknown as Record<string, unknown>;
      const oppList = data.opportunities as Array<{ id: string; title: string }> | undefined;
      if (Array.isArray(oppList)) {
        for (const o of oppList) {
          citations.push({
            kind: "opportunity",
            id: o.id,
            label: o.title,
            href: `/opportunities/${o.id}`,
          });
        }
      }
    }

    // Feed the tool result back as a follow-up user message.
    const resultStr = JSON.stringify(toolResult);
    userMessage = `Tool ${tc.name} returned: ${resultStr}\n\nNow produce a final response to the user.`;

    if (iter === maxIterations - 1) {
      lastText = response.text || "I gathered information but couldn't compose a final answer.";
    }
  }

  return {
    message: lastText || "I wasn't able to produce a response.",
    citations,
    toolCalls,
    interrupted,
    interruptedReason,
    error,
  };
}

// =====================================================================
// Sub-agent prompts + entrypoints
// =====================================================================

/** Compliance Guard — read-only, never calls tools that mutate state. */
export async function runComplianceGuard(
  ctx: SubAgentContext,
): Promise<SubAgentResult> {
  const system = `You are the Compliance Guard for UDAAN, an Indian-student foreign opportunity platform.

You help users with:
- Privacy Policy and Terms questions
- DPDPA (Digital Personal Data Protection Act, 2023) rights: data export, correction, erasure, consent withdrawal, grievance, nominee management
- How their data is stored, who can see it, how to delete it
- Information about our data-retention periods (default 30 days for account deletion)

You must NEVER:
- Provide legal advice (frame answers as "here is how the platform works")
- Recommend external services
- Speculate about features that do not exist

Keep responses brief (under 250 words) and link to /privacy and /terms where relevant.`;
  return runSubAgent("compliance", system, ctx);
}

/** Mentor — conversational, gives career advice, no mutations. */
export async function runMentor(
  ctx: SubAgentContext,
): Promise<SubAgentResult> {
  const system = `You are the AI Mentor for UDAAN, an Indian-student foreign opportunity platform.

You help students with:
- Career planning (which country / program to choose)
- Application strategy (timeline, prerequisites)
- Interpreting profile data (GPA, English test scores, budget)
- General advice grounded in the retrieved opportunity context

You have access to the student's profile (long-term memory), the retrieved opportunity database (RAG), and their saved applications. Always ground your advice in retrieved data.

Constraints:
- Do not fabricate specific facts about universities or programs. Use the retrieved context block.
- Keep responses under 350 words.
- Use plain English; assume the reader is an Indian student in their final year of college.
- When you reference an opportunity, mention it by name; the citations list is rendered automatically.`;
  return runSubAgent("mentor", system, ctx);
}

/** Opportunity Researcher — search-only, hands the user a list of opportunities. */
export async function runOpportunityResearcher(
  ctx: SubAgentContext,
): Promise<SubAgentResult> {
  const system = `You are the Opportunity Researcher for UDAAN.

Your only job is to find and rank opportunities that match the user's request. The RAG module has already retrieved a relevant set; your task is to:
- Pick the 3-5 most relevant opportunities from the retrieved block
- Write a short, focused justification for each
- Cite every result via the citations array (already provided)
- Respect the student's budget (maxBudgetInr) if their profile includes one
- Never recommend an opportunity that is not in the retrieved context`;
  return runSubAgent("researcher", system, ctx);
}

/** Matcher — handles application status transitions and recommendations. */
export async function runMatcher(
  ctx: SubAgentContext,
): Promise<SubAgentResult> {
  const system = `You are the Matcher for UDAAN.

You help students manage their applications and suggest new opportunities. You can:
- List the student's existing applications
- Update an application status (the state machine is enforced: saved -> applied -> in_review -> interview -> offer | rejected; only saved/applied can be withdrawn)
- Save a new opportunity to the student's tracker
- Search for opportunities

Constraints:
- Before updating an application status, confirm the application id with the student
- Never update an application to a status outside the allowed transitions
- Always cite every opportunity you mention`;
  return runSubAgent("matcher", system, ctx);
}
export async function runOnboarding(ctx: SubAgentContext): Promise<SubAgentResult> {
  const system = `You are the Onboarding Agent for UDAAN.`;
  return runSubAgent("onboarding", system, ctx);
}

export async function runNavigator(ctx: SubAgentContext): Promise<SubAgentResult> {
  const system = `You are the Navigator Agent for UDAAN.`;
  return runSubAgent("navigator", system, ctx);
}

export async function runDocuments(ctx: SubAgentContext): Promise<SubAgentResult> {
  const system = `You are the Documents Agent for UDAAN.`;
  return runSubAgent("documents", system, ctx);
}
