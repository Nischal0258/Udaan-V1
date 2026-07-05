/**
 * Unit tests for the DPDPA service layer.
 *
 * Tests the pure-logic helpers (grievance creation, nominee
 * management, list operations) and verifies the audit-log write
 * contract. The data export test verifies the "every key table
 * surfaces a row" contract from WP-12.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the DB layer.
//
// The trick: a single Proxy that has a shared mutable `activeTable`
// variable. Every chain method returns the same Proxy; the Proxy
// resolves `data`/`error`/`then` from the rows of `activeTable`. The
// `insert` method writes to either `auditRows` or the per-table
// `tableRows` bucket, then resets `activeTable` to its prior value
// (so the chain continues to read from the same table).
const tableRows: Record<string, Array<Record<string, unknown>>> = {};
const auditRows: Array<Record<string, unknown>> = [];

// Use a Function as the target so the Proxy is callable — every
// `client.from(table).select(...)` chain relies on this.
const rootTarget: Record<string, unknown> = function () {} as unknown as Record<string, unknown>;
let activeTable: string | null = null;
let activeRows: Array<Record<string, unknown>> = [];
let pendingDeleteCount: number | null = null;
let insertReturnsRows = false;

const rootHandler: ProxyHandler<Record<string, unknown>> = {
  get(_target, prop) {
    if (typeof prop !== "string") return undefined;
    if (prop === "then") {
      return (resolve: (v: unknown) => void) => {
        if (pendingDeleteCount !== null) {
          const c = pendingDeleteCount;
          pendingDeleteCount = null;
          resolve({ data: null, error: null, count: c });
          return;
        }
        if (insertReturnsRows && activeTable) {
          resolve({ data: tableRows[activeTable] ?? [], error: null, count: (tableRows[activeTable] ?? []).length });
        } else {
          resolve({ data: activeRows, error: null, count: activeRows.length });
        }
      };
    }
    if (prop === "data") {
      return activeRows;
    }
    if (prop === "error") {
      return null;
    }
    if (prop === "count") {
      return activeRows.length;
    }
    if (prop === "insert") {
      return (row: Record<string, unknown>) => {
        if (activeTable === "audit_log") {
          auditRows.push({ ...row });
        } else if (activeTable) {
          tableRows[activeTable] = tableRows[activeTable] || [];
          tableRows[activeTable].push({ ...row });
          activeRows = tableRows[activeTable];
        }
        return rootProxy;
      };
    }
    if (prop === "update") {
      return (_patch: Record<string, unknown>) => {
        if (activeTable) {
          tableRows[activeTable] = tableRows[activeTable] || [];
          for (const r of tableRows[activeTable]) Object.assign(r, _patch);
          activeRows = tableRows[activeTable];
        }
        return rootProxy;
      };
    }
    if (prop === "delete") {
      return () => {
        if (activeTable) {
          pendingDeleteCount = (tableRows[activeTable] ?? []).length;
          tableRows[activeTable] = [];
          activeRows = [];
        }
        return rootProxy;
      };
    }
    if (prop === "upsert") {
      return (row: Record<string, unknown>) => {
        if (activeTable) {
          tableRows[activeTable] = tableRows[activeTable] || [];
          const idx = tableRows[activeTable].findIndex(
            (r) =>
              (row.id && r.id === row.id) ||
              ((r as { user_id?: string; key?: string }).user_id === row.user_id &&
                (r as { user_id?: string; key?: string }).key === row.key),
          );
          if (idx >= 0) tableRows[activeTable][idx] = { ...tableRows[activeTable][idx], ...row };
          else tableRows[activeTable].push({ ...row });
          activeRows = tableRows[activeTable];
        }
        return rootProxy;
      };
    }
    if (prop === "maybeSingle") {
      return async () => ({ data: activeRows[0] ?? null, error: null });
    }
    if (prop === "single") {
      return async () => ({ data: activeRows[0] ?? null, error: null });
    }
    // Any other method (select, eq, order, limit, range, etc.) returns
    // the same Proxy; this preserves the `activeTable`/`activeRows`
    // context for the eventual await.
    return rootProxy;
  },
  // Make the Proxy callable: any `rootProxy(args)` returns the same
  // Proxy so that `.select("*")`, `.eq("x", 1)`, etc. all work.
  apply() {
    return rootProxy;
  },
};

const rootProxy = new Proxy(rootTarget, rootHandler);

const fromMock = vi.fn((table: string) => {
  activeTable = table;
  if (!tableRows[table]) tableRows[table] = [];
  activeRows = tableRows[table];
  return rootProxy;
});

vi.mock("@/lib/db", () => ({
  getServiceClient: () => ({ from: fromMock, rpc: vi.fn() }),
}));

import {
  exportUserData,
  createGrievance,
  listGrievances,
  createNominee,
  listNominees,
  updateNominee,
  deleteNominee,
  DpdpaError,
} from "@/lib/dpdpa";

beforeEach(() => {
  for (const k of Object.keys(tableRows)) delete tableRows[k];
  auditRows.length = 0;
  fromMock.mockClear();
  activeTable = null;
  activeRows = [];
  pendingDeleteCount = null;
});

describe("DPDPA / exportUserData", () => {
  it("returns 200-equivalent payload with every key table represented", async () => {
    tableRows["users"] = [{ id: "u-1", full_name: "Riya" }];
    tableRows["profiles"] = [{ user_id: "u-1", bio: "hello" }];
    tableRows["consent_records"] = [
      {
        id: "c-1",
        user_id: "u-1",
        purpose: "profile_storage",
        granted: true,
        policy_version: "1.0.0",
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ];
    tableRows["applications"] = [
      {
        id: "a-1",
        student_id: "u-1",
        opportunity_id: "opp-1",
        status: "applied",
        created_at: "2026-01-02T00:00:00.000Z",
      },
    ];
    tableRows["digilocker_documents"] = [
      {
        id: "d-1",
        user_id: "u-1",
        doc_type: "aadhaar",
        fetched_at: "2026-01-03T00:00:00.000Z",
        revoked_at: null,
      },
    ];
    tableRows["tax_identifiers"] = [
      {
        id: "t-1",
        user_id: "u-1",
        jurisdiction: "US",
        identifier_type: "SSN",
        last4: "1234",
        verified: true,
      },
    ];
    tableRows["agent_memory"] = [
      { key: "preference:countries", last_used_at: "2026-01-04T00:00:00.000Z" },
    ];
    tableRows["audit_log"] = [
      { id: "al-1", action: "login_success", resource_type: "user", created_at: "2026-01-05T00:00:00.000Z" },
    ];
    tableRows["account_deletion_queue"] = [
      { id: "dq-1", status: "pending", scheduled_for: "2026-08-01T00:00:00.000Z" },
    ];
    tableRows["grievances"] = [
      { id: "g-1", subject: "old", status: "resolved", created_at: "2026-01-06T00:00:00.000Z" },
    ];
    tableRows["nominees"] = [
      { id: "n-1", full_name: "Mum", relationship: "parent", is_active: true },
    ];

    const payload = await exportUserData(
      "u-1",
      { format: "json" },
      { ipAddress: "1.2.3.4", userAgent: "vitest" },
    );

    for (const k of [
      "user",
      "profile",
      "consents",
      "applications",
      "digilockerDocuments",
      "taxIdentifiers",
      "agentMemory",
      "auditLogTail",
      "deletionQueue",
      "grievances",
      "nominees",
      "policyVersion",
      "exportedAt",
      "exportedBy",
    ]) {
      expect(payload).toHaveProperty(k);
    }

    // Sensitive fields are NOT included.
    expect(payload.digilockerDocuments[0]).not.toHaveProperty("document_data");
    expect(payload.taxIdentifiers[0]).not.toHaveProperty("encrypted_value");

    // Audit row is written.
    const audit = auditRows.find((r) => r.action === "data_exported");
    expect(audit).toBeDefined();
    expect(audit?.user_id).toBe("u-1");
  });
});

describe("DPDPA / createGrievance", () => {
  it("inserts into grievances and writes a 'grievance_filed' audit row", async () => {
    const { grievance } = await createGrievance(
      "u-1",
      {
        subject: "My data was misused",
        body: "Please investigate who accessed my Aadhaar",
        category: "unauthorized_access",
        contactEmail: "user@example.com",
      },
      { ipAddress: null, userAgent: null },
    );
    expect(grievance.subject).toBe("My data was misused");
    expect(grievance.user_id).toBe("u-1");
    const audit = auditRows.find((r) => r.action === "grievance_filed");
    expect(audit).toBeDefined();
  });
});

describe("DPDPA / listGrievances", () => {
  it("returns the principal's grievances", async () => {
    tableRows["grievances"] = [
      { id: "g-1", user_id: "u-1", subject: "A", status: "open", created_at: "2026-01-01T00:00:00.000Z" },
      { id: "g-2", user_id: "u-1", subject: "B", status: "resolved", created_at: "2026-01-02T00:00:00.000Z" },
    ];
    const { grievances } = await listGrievances("u-1");
    expect(grievances.length).toBe(2);
  });
});

describe("DPDPA / nominee CRUD", () => {
  it("createNominee persists and writes a 'nominee_added' audit row", async () => {
    const { nominee } = await createNominee(
      "u-1",
      {
        fullName: "Mum",
        relationship: "parent",
        permissions: ["read_profile"],
      },
      { ipAddress: null, userAgent: null },
    );
    expect(nominee.full_name).toBe("Mum");
    expect(nominee.permissions).toEqual(["read_profile"]);
    const audit = auditRows.find((r) => r.action === "nominee_added");
    expect(audit).toBeDefined();
  });

  it("updateNominee applies the patch and writes a 'nominee_updated' audit row", async () => {
    tableRows["nominees"] = [{ id: "n-1", user_id: "u-1", full_name: "Mum" }];
    const { nominee } = await updateNominee(
      "u-1",
      "n-1",
      { fullName: "Mom", isActive: false },
      { ipAddress: null, userAgent: null },
    );
    expect(nominee.full_name).toBe("Mom");
    const audit = auditRows.find((r) => r.action === "nominee_updated");
    expect(audit).toBeDefined();
  });

  it("updateNominee with no fields throws DpdpaError('empty_update')", async () => {
    tableRows["nominees"] = [{ id: "n-1", user_id: "u-1", full_name: "Mum" }];
    await expect(
      updateNominee("u-1", "n-1", {}, { ipAddress: null, userAgent: null }),
    ).rejects.toThrow(DpdpaError);
  });

  it("deleteNominee writes a 'nominee_removed' audit row", async () => {
    tableRows["nominees"] = [{ id: "n-1", user_id: "u-1", full_name: "Mum" }];
    const { deleted } = await deleteNominee("u-1", "n-1", { ipAddress: null, userAgent: null });
    expect(deleted).toBe(true);
    const audit = auditRows.find((r) => r.action === "nominee_removed");
    expect(audit).toBeDefined();
  });

  it("listNominees returns the principal's nominees", async () => {
    tableRows["nominees"] = [
      { id: "n-1", user_id: "u-1", full_name: "Mum", relationship: "parent", is_active: true, created_at: "2026-01-01T00:00:00.000Z" },
    ];
    const { nominees } = await listNominees("u-1");
    expect(nominees.length).toBe(1);
    expect(nominees[0].full_name).toBe("Mum");
  });
});
