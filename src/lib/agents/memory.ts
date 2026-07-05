/**
 * Long-term memory for the AI agent.
 *
 * The agent needs to remember things across sessions:
 *   - the student's preferred countries
 *   - their target budget (e.g., "12 LPA")
 *   - their long-term career goals
 *   - any specific constraints (no US, prefers Europe, etc.)
 *
 * This module wraps the `agent_memory` table. Keys are namespaced
 * (e.g. "preference:country", "goal:career") and values are JSONB.
 *
 * Short-term memory (a single conversation thread) is provided by
 * `agent_sessions.messages` and is handled by the supervisor's
 * `load_context` node.
 */
import { getServiceClient } from "@/lib/db";

export const MEMORY_KEYS = {
  preferredCountries: "preference:countries",
  preferredBudgetLpa: "preference:budget_lpa",
  preferredProgramTypes: "preference:program_types",
  careerGoal: "goal:career",
  constraints: "constraints:general",
  lastQuery: "context:last_query",
} as const;

export type MemoryKey = (typeof MEMORY_KEYS)[keyof typeof MEMORY_KEYS] | string;

export interface MemoryRecord {
  id: string;
  userId: string;
  key: string;
  value: unknown;
  lastUsedAt: string;
  createdAt: string;
  updatedAt: string;
}

/** Read a single memory record for a user. Returns null if missing. */
export async function getMemory(
  userId: string,
  key: MemoryKey,
): Promise<MemoryRecord | null> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("agent_memory")
    .select("*")
    .eq("user_id", userId)
    .eq("key", key)
    .maybeSingle();
  if (error) {
    // Don't throw — the agent should degrade gracefully when memory is unavailable.
    // eslint-disable-next-line no-console
    console.error("[memory] get failed:", error.message);
    return null;
  }
  if (!data) return null;
  return data as unknown as MemoryRecord;
}

/** Read many memory records for a user. Missing keys are silently skipped. */
export async function getMemories(
  userId: string,
  keys: ReadonlyArray<MemoryKey>,
): Promise<Record<string, MemoryRecord>> {
  if (keys.length === 0) return {};
  const client = getServiceClient();
  const { data, error } = await client
    .from("agent_memory")
    .select("*")
    .eq("user_id", userId)
    .in("key", keys as string[]);
  if (error) {
    // eslint-disable-next-line no-console
    console.error("[memory] getMany failed:", error.message);
    return {};
  }
  const out: Record<string, MemoryRecord> = {};
  for (const r of data ?? []) {
    out[(r as unknown as MemoryRecord).key] = r as unknown as MemoryRecord;
  }
  return out;
}

/** Upsert a memory record. Updates `last_used_at` automatically. */
export async function setMemory(
  userId: string,
  key: MemoryKey,
  value: unknown,
): Promise<MemoryRecord | null> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("agent_memory")
    .upsert(
      {
        user_id: userId,
        key,
        value: value as never,
        last_used_at: new Date().toISOString(),
      },
      { onConflict: "user_id,key" },
    )
    .select("*")
    .maybeSingle();
  if (error) {
    // eslint-disable-next-line no-console
    console.error("[memory] set failed:", error.message);
    return null;
  }
  return (data ?? null) as MemoryRecord | null;
}

/** Touch a record (bump `last_used_at`) without changing its value. */
export async function touchMemory(
  userId: string,
  key: MemoryKey,
): Promise<void> {
  const client = getServiceClient();
  const { error } = await client
    .from("agent_memory")
    .update({ last_used_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("key", key);
  if (error) {
    // eslint-disable-next-line no-console
    console.error("[memory] touch failed:", error.message);
  }
}

/** Delete a single memory record. Returns true if a row was removed. */
export async function deleteMemory(userId: string, key: MemoryKey): Promise<boolean> {
  const client = getServiceClient();
  const { error, count } = await client
    .from("agent_memory")
    .delete({ count: "exact" })
    .eq("user_id", userId)
    .eq("key", key);
  if (error) {
    // eslint-disable-next-line no-console
    console.error("[memory] delete failed:", error.message);
    return false;
  }
  return (count ?? 0) > 0;
}

/** Delete every memory record for a user. Called on account deletion. */
export async function deleteAllMemory(userId: string): Promise<number> {
  const client = getServiceClient();
  const { error, count } = await client
    .from("agent_memory")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  if (error) {
    // eslint-disable-next-line no-console
    console.error("[memory] deleteAll failed:", error.message);
    return 0;
  }
  return count ?? 0;
}

// =====================================================================
// Profile-derived memory
// =====================================================================

/**
 * Compose a profile-derived memory snapshot. This is what we feed the
 * LLM when a student asks for advice: their declared preferences plus
 * the persisted long-term memory keys.
 */
export interface MemorySnapshot {
  userId: string;
  preferredCountries: string[];
  preferredBudgetLpa: number | null;
  preferredProgramTypes: string[];
  careerGoal: string | null;
  constraints: string[];
  lastQuery: string | null;
}

export function emptyMemorySnapshot(userId: string): MemorySnapshot {
  return {
    userId,
    preferredCountries: [],
    preferredBudgetLpa: null,
    preferredProgramTypes: [],
    careerGoal: null,
    constraints: [],
    lastQuery: null,
  };
}

export async function loadMemorySnapshot(userId: string): Promise<MemorySnapshot> {
  const records = await getMemories(userId, [
    MEMORY_KEYS.preferredCountries,
    MEMORY_KEYS.preferredBudgetLpa,
    MEMORY_KEYS.preferredProgramTypes,
    MEMORY_KEYS.careerGoal,
    MEMORY_KEYS.constraints,
    MEMORY_KEYS.lastQuery,
  ]);
  const snap = emptyMemorySnapshot(userId);
  const countries = records[MEMORY_KEYS.preferredCountries]?.value;
  if (Array.isArray(countries)) snap.preferredCountries = countries.map(String);
  const budget = records[MEMORY_KEYS.preferredBudgetLpa]?.value;
  if (typeof budget === "number") snap.preferredBudgetLpa = budget;
  const programTypes = records[MEMORY_KEYS.preferredProgramTypes]?.value;
  if (Array.isArray(programTypes)) snap.preferredProgramTypes = programTypes.map(String);
  const goal = records[MEMORY_KEYS.careerGoal]?.value;
  if (typeof goal === "string") snap.careerGoal = goal;
  const constraints = records[MEMORY_KEYS.constraints]?.value;
  if (Array.isArray(constraints)) snap.constraints = constraints.map(String);
  const lastQuery = records[MEMORY_KEYS.lastQuery]?.value;
  if (typeof lastQuery === "string") snap.lastQuery = lastQuery;
  return snap;
}
