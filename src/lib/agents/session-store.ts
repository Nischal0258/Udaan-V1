/**
 * Agent session store.
 *
 * Persists the `agent_sessions` row to Supabase. One row per user turn
 * (not per tool call). The row holds:
 *   - the user's message and the assistant's final message
 *   - the routing decision (intent + sub-agent)
 *   - the running cost in USD and token counters
 *   - the status (active / completed / failed / abandoned)
 *
 * The supervisor wraps every turn in a transaction-like envelope:
 *   1. startSession()  -> creates the row, status='active'
 *   2. (run sub-agent)
 *   3. finishSession()  -> updates with assistant message, cost, status
 *
 * If the sub-agent throws, the supervisor calls failSession() instead
 * and the row is left in status='failed' with the error message.
 *
 * The store is also responsible for writing the per-turn audit row so
 * that the platform admin can later see what every agent did.
 */
import { getServiceClient } from "@/lib/db";
import type { AgentMessage, AgentSession, SessionStatus } from "@/lib/db.types";
import type { RoutingDecision, ToolCallRecord, Citation } from "./types";

export class AgentSessionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AgentSessionError";
  }
}

export interface StartSessionInput {
  userId: string;
  threadId: string;
  parentSessionId: string | null;
  userMessage: string;
  costCapUsd: number;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface StartSessionResult {
  sessionId: string;
}

/**
 * Create the `agent_sessions` row for a turn. The row starts as
 * `status='active'`, with the user message stored immediately so a
 * crash leaves an audit trail.
 */
export async function startSession(input: StartSessionInput): Promise<StartSessionResult> {
  const client = getServiceClient();
  const userMessage: AgentMessage = {
    role: "user",
    content: input.userMessage,
    timestamp: new Date().toISOString(),
  };
  const { data, error } = await client
    .from("agent_sessions")
    .insert({
      student_id: input.userId,
      thread_id: input.threadId,
      parent_session: input.parentSessionId,
      messages: [userMessage],
      cost_usd: 0,
      token_count_in: 0,
      token_count_out: 0,
      status: "active",
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new AgentSessionError(
      `Failed to start agent session: ${error?.message ?? "no row returned"}`,
    );
  }

  // Best-effort audit log
  await client.from("audit_log").insert({
    user_id: input.userId,
    action: "agent_session_started",
    resource_type: "agent_session",
    resource_id: data.id,
    ip_address: input.ipAddress ?? null,
    user_agent: input.userAgent ?? null,
    metadata: {
      thread_id: input.threadId,
      parent_session: input.parentSessionId,
      cost_cap_usd: input.costCapUsd,
    },
  });

  return { sessionId: data.id };
}

export interface FinishSessionInput {
  sessionId: string;
  userId: string;
  routing: RoutingDecision;
  assistantMessage: string;
  citations: Citation[];
  toolCalls: ToolCallRecord[];
  costUsd: number;
  tokenCountIn: number;
  tokenCountOut: number;
  status: SessionStatus;
  interrupted?: boolean;
  interruptedReason?: string | null;
  error?: string | null;
  metadata?: Record<string, unknown>;
}

/** Update the session row when the turn completes (success, error, or interrupt). */
export async function finishSession(input: FinishSessionInput): Promise<void> {
  const client = getServiceClient();
  const assistant: AgentMessage = {
    role: "assistant",
    content: input.assistantMessage,
    tool_calls: input.toolCalls.map((t) => ({
      name: t.tool,
      args: t.args,
      result: t.result,
    })),
    timestamp: new Date().toISOString(),
  };

  // Read the existing row to preserve the user message.
  const { data: existing, error: readErr } = await client
    .from("agent_sessions")
    .select("messages")
    .eq("id", input.sessionId)
    .maybeSingle();
  if (readErr) {
    throw new AgentSessionError(`Failed to read existing session: ${readErr.message}`);
  }
  const baseMessages = (existing?.messages as AgentMessage[] | null) ?? [];
  const messages = [...baseMessages, assistant];

  const { error } = await client
    .from("agent_sessions")
    .update({
      intent: input.routing.intent,
      sub_agent: input.routing.subAgent,
      messages,
      cost_usd: input.costUsd,
      token_count_in: input.tokenCountIn,
      token_count_out: input.tokenCountOut,
      status: input.status,
      ended_at: new Date().toISOString(),
    })
    .eq("id", input.sessionId);
  if (error) {
    throw new AgentSessionError(`Failed to finish agent session: ${error.message}`);
  }

  // Best-effort audit log
  await client.from("audit_log").insert({
    user_id: input.userId,
    action: "agent_session_finished",
    resource_type: "agent_session",
    resource_id: input.sessionId,
    metadata: {
      intent: input.routing.intent,
      sub_agent: input.routing.subAgent,
      status: input.status,
      cost_usd: input.costUsd,
      token_count_in: input.tokenCountIn,
      token_count_out: input.tokenCountOut,
      citation_count: input.citations.length,
      tool_call_count: input.toolCalls.length,
      interrupted: input.interrupted ?? false,
      interrupted_reason: input.interruptedReason ?? null,
      error: input.error ?? null,
      ...(input.metadata ?? {}),
    },
  });
}

/** Find recent sessions for a thread (used to provide conversation context to the next turn). */
export async function findRecentSessionsForThread(
  threadId: string,
  limit: number = 10,
): Promise<AgentSession[]> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("agent_sessions")
    .select("*")
    .eq("thread_id", threadId)
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) {
    throw new AgentSessionError(`Failed to list recent sessions: ${error.message}`);
  }
  return (data ?? []) as AgentSession[];
}

/** Compose the conversation history (system + user + assistant) from recent sessions. */
export function buildConversationHistory(sessions: AgentSession[]): AgentMessage[] {
  const ordered = [...sessions].sort((a, b) => a.started_at.localeCompare(b.started_at));
  const flat: AgentMessage[] = [];
  for (const s of ordered) {
    for (const m of s.messages) flat.push(m);
  }
  return flat;
}
