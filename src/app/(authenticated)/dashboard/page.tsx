"use client";
/**
 * /dashboard — the user's home base after sign-in.
 *
 * Shows a single-glance view: applications by status, recent activity,
 * linked documents, and 1-3 suggestions. Pulled from GET /api/dashboard.
 *
 * If onboarding is incomplete, the page surfaces a "Finish your profile"
 * CTA instead of the saved/applied panels.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import type { DashboardPayload } from "@/lib/dashboard";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/dashboard");
        const json = (await r.json()) as DashboardPayload & { error?: string };
        if (!r.ok) {
          setError(json.error ?? "Failed to load dashboard");
          return;
        }
        setData(json);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Network error");
      }
    })();
  }, []);

  if (error) {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>
    );
  }
  if (!data) {
    return <p className="text-sm text-gray-600">Loading your dashboard...</p>;
  }

  return (
    <div className="space-y-8">
      {!data.onboardingCompleted && (
        <div className="mb-6 rounded-lg border border-brand-200 bg-brand-50 p-4 shadow-sm dark:border-brand-900/50 dark:bg-brand-900/10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-brand-900 dark:text-brand-100">Finish your profile</h2>
              <p className="text-sm text-brand-700 dark:text-brand-300">
                Let us know a little about you so we can match you to the right opportunities.
              </p>
            </div>
            <Link href="/onboarding" className="btn-primary whitespace-nowrap">
              Set up profile
            </Link>
          </div>
        </div>
      )}

      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Your dashboard</h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            A glance at your applications, documents, and next moves.
          </p>
        </div>
        <Link href="/opportunities" className="btn-primary">
          Browse opportunities
        </Link>
      </header>

      <section>
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Applications</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Saved" value={data.applications.counts.saved} />
          <Stat label="Applied" value={data.applications.counts.applied} />
          <Stat label="In review" value={data.applications.counts.inReview + data.applications.counts.interview} />
          <Stat label="Offers" value={data.applications.counts.offer} />
        </div>
        <div className="mt-3 card">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Recent</h3>
          {data.applications.recent.length === 0 ? (
            <p className="mt-2 text-xs text-gray-500">
              Nothing yet. <Link href="/opportunities" className="text-brand-700 underline">Browse opportunities</Link>
              {" "}to save your first.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-gray-200 text-sm dark:divide-gray-800">
              {data.applications.recent.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{a.opportunity.title}</p>
                    <p className="text-xs text-gray-500">
                      {a.opportunity.hostOrganization} ({a.opportunity.country})
                    </p>
                  </div>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    {labelForStatus(a.status)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Documents</h2>
        <div className="mt-3 card">
          <p className="text-sm text-gray-700 dark:text-gray-200">
            <strong>{data.documents.linked}</strong> active document{data.documents.linked === 1 ? "" : "s"} linked via Digilocker.
          </p>
          {data.documents.summary.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm">
              {data.documents.summary.map((d) => (
                <li key={d.id} className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-gray-200">
                    {capitalize(d.docType.replaceAll("_", " "))}
                    {d.redacted.maskedId ? ` (${d.redacted.maskedId})` : ""}
                  </span>
                  <Link href="/documents" className="text-xs text-brand-700 underline">
                    Manage
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Link href="/documents" className="mt-3 inline-block text-sm text-brand-700 underline">
              Link a document
            </Link>
          )}
        </div>
      </section>

      {data.suggestions.length > 0 && (
        <section>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Suggestions</h2>
          <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
            {data.suggestions.map((s) => (
              <li key={s} className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
                {s}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-gray-200 bg-white p-3 text-center dark:border-gray-800 dark:bg-gray-900">
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}

function labelForStatus(s: string): string {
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
    default:
      return s;
  }
}

function capitalize(s: string): string {
  return s
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
