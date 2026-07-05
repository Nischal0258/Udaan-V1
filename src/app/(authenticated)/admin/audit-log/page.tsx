/**
 * Platform-admin only audit-log viewer.
 *
 *   /admin/audit-log
 *
 * Backed by GET /api/admin/audit-log. Renders a paginated, filterable
 * table of audit_log rows. Every state change (consent withdraw,
 * data export, data correction, tax-id decrypt, account deletion,
 * etc.) ends up here.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

interface AuditRow {
  id: string;
  user_id: string;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

const KNOWN_ACTIONS = [
  "",
  "data_exported",
  "data_correction_applied",
  "dpdpa_data_deletion_requested",
  "account_deletion_requested",
  "account_deletion_cancelled",
  "dpdpa_consent_withdrawn",
  "consent_withdrawn",
  "consent_granted",
  "grievance_filed",
  "nominee_added",
  "nominee_updated",
  "nominee_removed",
  "tax_id_added",
  "tax_id_deleted",
  "tax_id_admin_decrypted",
  "digilocker_doc_fetched",
  "digilocker_doc_revoked",
  "agent_session_started",
  "agent_session_completed",
  "agent_rag_query",
  "login_success",
  "login_failed",
  "logout",
  "signup_completed",
  "profile_created",
  "profile_updated",
  "profile_onboarded",
  "application_status_changed",
  "university_created",
  "university_updated",
  "university_deleted",
  "partnership_created",
  "partnership_updated",
  "partnership_deleted",
  "opportunity_created",
  "opportunity_updated",
  "opportunity_deleted",
  "opportunity_apply_redirect",
];

export default function AdminAuditLogPage() {
  const router = useRouter();
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string>("");
  const [action, setAction] = useState<string>("");
  const [from, setFrom] = useState<string>("");
  const [to, setTo] = useState<string>("");
  const [limit] = useState<number>(100);
  const [offset, setOffset] = useState<number>(0);
  const [authChecked, setAuthChecked] = useState<boolean>(false);

  useEffect(() => {
    // First, check that the user is platform_admin. The /api/auth/me
    // endpoint returns the user's role.
    (async () => {
      try {
        const me = await fetch("/api/auth/me", { cache: "no-store" });
        if (me.status === 401) {
          router.replace("/signup");
          return;
        }
        const j = (await me.json()) as { user?: { role?: string } };
        if (j.user?.role !== "platform_admin") {
          setError("This page is restricted to platform admins.");
          setAuthChecked(true);
          return;
        }
        setAuthChecked(true);
      } catch {
        setError("Failed to verify your role.");
        setAuthChecked(true);
      }
    })();
  }, [router]);

  useEffect(() => {
    if (!authChecked) return;
    if (error) return;
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (userId) params.set("userId", userId);
    if (action) params.set("action", action);
    if (from) params.set("from", new Date(from).toISOString());
    if (to) params.set("to", new Date(to).toISOString());
    params.set("limit", String(limit));
    params.set("offset", String(offset));
    fetch(`/api/admin/audit-log?${params.toString()}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) {
          const j = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error ?? `HTTP ${r.status}`);
        }
        return r.json() as Promise<{ items: AuditRow[]; total: number; limit: number; offset: number }>;
      })
      .then((j) => {
        if (cancelled) return;
        setRows(j.items);
        setTotal(j.total);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authChecked, error, userId, action, from, to, limit, offset]);

  const pageInfo = useMemo(() => {
    const start = rows.length ? offset + 1 : 0;
    const end = offset + rows.length;
    return { start, end };
  }, [rows, offset]);

  if (error) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Audit log</h1>
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      </div>
    );
  }

  if (!authChecked) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Audit log</h1>
        <p className="text-sm text-gray-500">Checking your role…</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Every state change in the platform writes a row here. Filter by user, action, or date
        range. Total: <strong>{total.toLocaleString()}</strong> rows.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm">
          <span className="block text-xs font-medium text-gray-500">User ID (UUID)</span>
          <input
            type="text"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="00000000-0000-0000-0000-000000000000"
            className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 text-sm dark:border-gray-700 dark:bg-gray-900"
          />
        </label>
        <label className="text-sm">
          <span className="block text-xs font-medium text-gray-500">Action</span>
          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 text-sm dark:border-gray-700 dark:bg-gray-900"
          >
            {KNOWN_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a === "" ? "(any)" : a}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="block text-xs font-medium text-gray-500">From</span>
          <input
            type="datetime-local"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 text-sm dark:border-gray-700 dark:bg-gray-900"
          />
        </label>
        <label className="text-sm">
          <span className="block text-xs font-medium text-gray-500">To</span>
          <input
            type="datetime-local"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 text-sm dark:border-gray-700 dark:bg-gray-900"
          />
        </label>
      </div>

      <div className="flex items-center justify-between text-sm">
        <div>
          Showing {pageInfo.start}–{pageInfo.end} of {total}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setOffset(Math.max(0, offset - limit))}
            disabled={offset === 0 || loading}
            className="rounded border border-gray-300 px-2 py-1 disabled:opacity-50 dark:border-gray-700"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => setOffset(offset + limit)}
            disabled={offset + limit >= total || loading}
            className="rounded border border-gray-300 px-2 py-1 disabled:opacity-50 dark:border-gray-700"
          >
            Next
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded border border-gray-200 dark:border-gray-800">
        <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
          <thead className="bg-gray-50 dark:bg-gray-900">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">When</th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Action</th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">User</th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Resource</th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-900">
            {rows.length === 0 && !loading && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-gray-500">
                  No rows match the current filters.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-900">
                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-gray-500">{new Date(r.created_at).toLocaleString()}</td>
                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{r.action}</td>
                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-gray-500" title={r.user_id}>{r.user_id.slice(0, 8)}…</td>
                <td className="whitespace-nowrap px-3 py-2 text-xs">
                  {r.resource_type ?? "—"}
                  {r.resource_id ? <span className="ml-1 font-mono text-gray-500">{r.resource_id.slice(0, 8)}…</span> : null}
                </td>
                <td className="max-w-md truncate px-3 py-2 text-xs text-gray-500" title={JSON.stringify(r.metadata)}>
                  {r.metadata ? JSON.stringify(r.metadata) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
