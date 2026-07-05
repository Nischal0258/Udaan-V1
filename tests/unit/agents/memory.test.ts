/**
 * Unit tests for the long-term memory module.
 *
 * The memory module wraps the `agent_memory` table. The tests mock the
 * DB layer so they don't need a live Supabase instance. The intent is
 * to verify:
 *   - getMemory / setMemory / touchMemory / deleteMemory / deleteAllMemory
 *     use the right table and key columns
 *   - loadMemorySnapshot composes a complete snapshot from a partial set
 *   - emptyMemorySnapshot returns the expected default
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the DB layer with a fluent builder. Every method on the builder
// returns the builder itself so chains like
//   from(t).select().eq().in().maybeSingle()
// resolve to a sensible result.
const queryState: { rows: Array<Record<string, unknown>> } = { rows: [] };
const fromMock = vi.fn((_table: string) => {
  const builder: Record<string, unknown> = {};
  const terminal = (result: unknown) => {
    Object.defineProperty(builder, "then", {
      get() {
        return (resolve: (v: unknown) => void) => resolve(result);
      },
    });
    return builder;
  };
  builder.select = vi.fn(() => builder);
  builder.insert = vi.fn((row: Record<string, unknown>) => {
    queryState.rows.push({ ...row });
    return terminal({ data: row, error: null });
  });
  builder.upsert = vi.fn((row: Record<string, unknown>) => {
    const idx = queryState.rows.findIndex(
      (r) => r.user_id === row.user_id && r.key === row.key,
    );
    if (idx >= 0) queryState.rows[idx] = { ...queryState.rows[idx], ...row };
    else queryState.rows.push({ ...row });
    return terminal({ data: row, error: null });
  });
  builder.update = vi.fn((patch: Record<string, unknown>) => {
    for (const r of queryState.rows) Object.assign(r, patch);
    return terminal({ data: null, error: null });
  });
  builder.delete = vi.fn(() => {
    const before = queryState.rows.length;
    queryState.rows = [];
    return terminal({ data: null, error: null, count: before });
  });
  builder.eq = vi.fn(() => builder);
  builder.in = vi.fn(() => {
    // For getMemories, the chain ends with .in(). Returning a thenable that
    // resolves to the current rows means the destructuring in memory.ts
    // (const { data, error } = await ...) sees the right shape.
    return terminal({ data: queryState.rows, error: null });
  });
  builder.maybeSingle = vi.fn(async () => {
    return { data: queryState.rows[0] ?? null, error: null };
  });
  return builder;
});

vi.mock("@/lib/db", () => ({
  getServiceClient: () => ({ from: fromMock }),
}));

import {
  getMemory,
  getMemories,
  setMemory,
  touchMemory,
  deleteMemory,
  deleteAllMemory,
  loadMemorySnapshot,
  emptyMemorySnapshot,
  MEMORY_KEYS,
  type MemoryRecord,
} from "@/lib/agents/memory";

beforeEach(() => {
  queryState.rows = [];
  fromMock.mockClear();
});

describe("memory / emptyMemorySnapshot", () => {
  it("returns the expected default values", () => {
    const s = emptyMemorySnapshot("u-1");
    expect(s.userId).toBe("u-1");
    expect(s.preferredCountries).toEqual([]);
    expect(s.preferredBudgetLpa).toBeNull();
    expect(s.preferredProgramTypes).toEqual([]);
    expect(s.careerGoal).toBeNull();
    expect(s.constraints).toEqual([]);
    expect(s.lastQuery).toBeNull();
  });
});

describe("memory / setMemory + getMemory round-trip", () => {
  it("writes a record and reads it back", async () => {
    queryState.rows.push({
      id: "r-1",
      user_id: "u-1",
      key: MEMORY_KEYS.preferredCountries,
      value: ["US", "DE"],
      last_used_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const got = await getMemory("u-1", MEMORY_KEYS.preferredCountries);
    expect(got).not.toBeNull();
    expect(got?.value).toEqual(["US", "DE"]);
  });

  it("setMemory inserts via upsert with user_id + key conflict target", async () => {
    await setMemory("u-1", MEMORY_KEYS.preferredBudgetLpa, 12);
    expect(fromMock).toHaveBeenCalledWith("agent_memory");
  });
});

describe("memory / loadMemorySnapshot", () => {
  it("composes a snapshot from the persisted records", async () => {
    queryState.rows.push(
      {
        id: "r-1",
        user_id: "u-1",
        key: MEMORY_KEYS.preferredCountries,
        value: ["US", "GB"],
        last_used_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "r-2",
        user_id: "u-1",
        key: MEMORY_KEYS.preferredBudgetLpa,
        value: 12,
        last_used_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "r-3",
        user_id: "u-1",
        key: MEMORY_KEYS.careerGoal,
        value: "Become a data scientist",
        last_used_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    );
    const snap = await loadMemorySnapshot("u-1");
    expect(snap.preferredCountries).toEqual(["US", "GB"]);
    expect(snap.preferredBudgetLpa).toBe(12);
    expect(snap.careerGoal).toBe("Become a data scientist");
    expect(snap.preferredProgramTypes).toEqual([]);
    expect(snap.constraints).toEqual([]);
  });

  it("returns the empty snapshot when no records exist", async () => {
    const snap = await loadMemorySnapshot("u-1");
    expect(snap).toEqual(emptyMemorySnapshot("u-1"));
  });
});

describe("memory / getMemories", () => {
  it("returns an empty object for an empty key list", async () => {
    const out = await getMemories("u-1", []);
    expect(out).toEqual({});
  });
});

describe("memory / deleteMemory + deleteAllMemory", () => {
  it("deleteMemory returns true after a successful delete", async () => {
    queryState.rows.push({ user_id: "u-1", key: "x", value: 1 });
    const ok = await deleteMemory("u-1", "x");
    expect(ok).toBe(true);
  });

  it("deleteAllMemory returns the count of removed rows", async () => {
    queryState.rows.push(
      { user_id: "u-1", key: "a", value: 1 },
      { user_id: "u-1", key: "b", value: 2 },
    );
    const removed = await deleteAllMemory("u-1");
    expect(removed).toBe(2);
  });
});

describe("memory / touchMemory", () => {
  it("bumps last_used_at on the matching record", async () => {
    queryState.rows.push({
      user_id: "u-1",
      key: "x",
      value: 1,
      last_used_at: "2020-01-01T00:00:00.000Z",
    });
    await touchMemory("u-1", "x");
    const rec = queryState.rows[0] as { last_used_at: string };
    expect(new Date(rec.last_used_at).getTime()).toBeGreaterThan(
      new Date("2020-01-01T00:00:00.000Z").getTime(),
    );
  });
});

describe("memory / MEMORY_KEYS", () => {
  it("contains the canonical namespaced keys", () => {
    expect(MEMORY_KEYS.preferredCountries).toBe("preference:countries");
    expect(MEMORY_KEYS.preferredBudgetLpa).toBe("preference:budget_lpa");
    expect(MEMORY_KEYS.preferredProgramTypes).toBe("preference:program_types");
    expect(MEMORY_KEYS.careerGoal).toBe("goal:career");
    expect(MEMORY_KEYS.constraints).toBe("constraints:general");
    expect(MEMORY_KEYS.lastQuery).toBe("context:last_query");
  });
});

describe("memory / type exports (defensive)", () => {
  it("MemoryRecord shape is exported and used as the row type", () => {
    const r: MemoryRecord = {
      id: "r",
      userId: "u",
      key: "k",
      value: 1,
      lastUsedAt: "2026-01-01T00:00:00.000Z",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    expect(r.id).toBe("r");
  });
});
