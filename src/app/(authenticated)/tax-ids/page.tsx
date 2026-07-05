/**
 * /tax-ids — the student's tax identifier tracker.
 *
 * Client component. Renders the user's existing tax IDs (metadata
 * only) and links to /tax-ids/add for new entries. Delete is
 * immediate; in a future WP we will require a confirmation modal.
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { TAX_ID_REGISTRY, type PublicTaxIdKind } from "@/lib/tax-id-registry";
import { toPublicKind } from "@/lib/tax-id-registry";

interface TaxIdRow {
  id: string;
  jurisdiction: string;
  identifierType: string;
  last4: string;
  verified: boolean;
  verifiedAt: string | null;
  verifiedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

const KIND_LOOKUP = new Map<string, PublicTaxIdKind>(
  TAX_ID_REGISTRY.map((k) => [`${k.jurisdiction}:${k.identifierType}`, toPublicKind(k)]),
);

export default function TaxIdsPage() {
  const [items, setItems] = useState<TaxIdRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const r = await fetch("/api/tax-ids");
      const json = (await r.json()) as { items?: TaxIdRow[]; error?: string };
      if (!r.ok) {
        setError(json.error ?? "Failed to load tax IDs");
        return;
      }
      setItems(json.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function remove(id: string) {
    if (!confirm("Remove this tax identifier? This cannot be undone.")) return;
    setBusyId(id);
    try {
      const r = await fetch(`/api/tax-ids/${id}`, { method: "DELETE" });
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

  if (items === null) {
    return <p className="text-sm text-gray-500">Loading your tax identifiers...</p>;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            Tax identifiers
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            Store encrypted tax IDs from foreign jurisdictions. Each one is
            stored encrypted at rest and only the last four characters are
            ever shown back in the UI.
          </p>
        </div>
        <Link href="/tax-ids/add" className="btn-primary">
          Add a tax ID
        </Link>
      </header>

      {items.length === 0 ? (
        <p className="card text-sm text-gray-700 dark:text-gray-200">
          You haven&rsquo;t added any tax identifiers yet.{" "}
          <Link href="/tax-ids/add" className="text-brand-700 underline">
            Add your first
          </Link>{" "}
          to share it with future applications.
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((it) => {
            const kind = KIND_LOOKUP.get(`${it.jurisdiction}:${it.identifierType}`);
            return (
              <li key={it.id} className="card flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {kind?.displayName ?? `${it.identifierType} (${it.jurisdiction})`}
                  </p>
                  <p className="text-xs text-gray-500">
                    {it.jurisdiction} &middot; {it.identifierType} &middot; ends in
                    <span className="ml-1 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                      {it.last4}
                    </span>
                  </p>
                  <p className="text-xs text-gray-500">
                    Added {new Date(it.createdAt).toLocaleDateString()} &middot;{" "}
                    {it.verified ? (
                      <span className="text-green-700">verified</span>
                    ) : (
                      <span>self-attested</span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void remove(it.id)}
                  disabled={busyId === it.id}
                  className="text-xs text-red-700 underline"
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
