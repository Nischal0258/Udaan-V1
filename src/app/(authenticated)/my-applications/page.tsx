"use client";
/**
 * /my-applications — the student's application tracker.
 *
 * Renders the student's own applications (from GET /api/applications) with
 * the current status, the linked opportunity, and a status-transition
 * control for each row. Status changes are PATCHed to
 * /api/applications/[id]; the store enforces the allowed transition map.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { APPLICATION_STATUSES, APPLICATION_STATUS_TRANSITIONS } from "@/lib/schemas/opportunity";
import type { ApplicationStatus } from "@/lib/db.types";

interface ApplicationRow {
  id: string;
  status: ApplicationStatus;
  notes: string | null;
  opportunity_id: string;
  updated_at: string;
}

interface OpportunityLite {
  id: string;
  title: string;
  type: string;
  host_organization: string;
  country: string;
  city: string | null;
  deadline: string | null;
}

interface ListResponse {
  applications: ApplicationRow[];
  opportunities: Record<string, OpportunityLite>;
  error?: string;
}

export default function MyApplicationsPage() {
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const r = await fetch("/api/applications");
      const json = (await r.json()) as ListResponse & { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Failed to load applications");
        return;
      }
      // The list endpoint returns just applications; we also need the
      // embedded opportunity details for display. Fetch them in one shot
      // via /api/opportunities?ids=... or just render what we have.
      // For simplicity, use a separate fetch: GET each opportunity by id.
      const opps: Record<string, OpportunityLite> = {};
      await Promise.all(
        json.applications.map(async (a) => {
          try {
            const rr = await fetch(`/api/opportunities/${a.opportunity_id}`);
            const jj = (await rr.json()) as { opportunity?: OpportunityLite };
            if (jj.opportunity) opps[a.opportunity_id] = jj.opportunity;
          } catch {
            // skip; will render without opportunity details
          }
        }),
      );
      setData({ applications: json.applications, opportunities: opps });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function transition(id: string, next: ApplicationStatus) {
    setBusyId(id);
    setError(null);
    try {
      const r = await fetch(`/api/applications/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const json = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Failed to update status");
        return;
      }
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this application? This cannot be undone.")) return;
    setBusyId(id);
    try {
      const r = await fetch(`/api/applications/${id}`, { method: "DELETE" });
      if (!r.ok) {
        const json = (await r.json()) as { error?: string };
        setError(json.error ?? "Failed to delete");
        return;
      }
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setBusyId(null);
    }
  }

  if (error) {
    return (
      <div className="space-y-4">
        <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
        <button onClick={() => void reload()} className="btn-secondary">
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return <p className="text-sm text-gray-500">Loading your applications...</p>;
  }

  if (data.applications.length === 0) {
    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            My applications
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            Track saved and submitted applications.
          </p>
        </header>
        <p className="card text-sm text-gray-700 dark:text-gray-200">
          No applications yet.{" "}
          <Link href="/opportunities" className="text-brand-700 underline">
            Browse opportunities
          </Link>{" "}
          to save your first.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
          My applications
        </h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          {data.applications.length} application
          {data.applications.length === 1 ? "" : "s"} tracked. Update statuses as you
          progress; transitions follow the platform&rsquo;s allowed map.
        </p>
      </header>

      <ul className="space-y-3">
        {data.applications.map((a) => {
          const opp = data.opportunities[a.opportunity_id];
          const allowed = APPLICATION_STATUS_TRANSITIONS[a.status] ?? [];
          return (
            <li key={a.id} className="card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/opportunities/${a.opportunity_id}`}
                    className="text-sm font-semibold text-gray-900 hover:underline dark:text-white"
                  >
                    {opp ? opp.title : `Opportunity ${a.opportunity_id.slice(0, 8)}...`}
                  </Link>
                  {opp && (
                    <p className="text-xs text-gray-500">
                      {opp.host_organization}
                      {opp.city ? `, ${opp.city}` : ""} ({opp.country}) · {opp.type}
                    </p>
                  )}
                </div>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                  {labelFor(a.status)}
                </span>
              </div>

              {a.notes && (
                <p className="text-xs text-gray-500">Notes: {a.notes}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <span>Last updated {new Date(a.updated_at).toLocaleString()}</span>
              </div>

              {allowed.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-gray-500">Move to:</span>
                  {allowed.map((next) => (
                    <button
                      key={next}
                      type="button"
                      onClick={() => void transition(a.id, next)}
                      disabled={busyId === a.id}
                      className="btn-secondary text-xs"
                    >
                      {labelFor(next)}
                    </button>
                  ))}
                </div>
              )}

              {APPLICATION_STATUSES.includes(a.status) &&
                (a.status === "saved" || a.status === "applied") && (
                  <button
                    type="button"
                    onClick={() => void remove(a.id)}
                    disabled={busyId === a.id}
                    className="text-xs text-red-700 underline"
                  >
                    Remove
                  </button>
                )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function labelFor(s: ApplicationStatus): string {
  switch (s) {
    case "saved":
      return "Saved";
    case "applied":
      return "Applied";
    case "in_review":
      return "In review";
    case "interview":
      return "Interview";
    case "offer":
      return "Offer";
    case "rejected":
      return "Rejected";
    case "withdrawn":
      return "Withdrawn";
    default: {
      // Exhaustiveness check.
      const _exhaustive: never = s;
      return _exhaustive;
    }
  }
}
