/**
 * /tax-ids/add — jurisdiction-aware tax ID entry form.
 *
 * Client component. Step 1: pick a jurisdiction; the form then narrows
 * to the supported identifier types for that jurisdiction. Step 2:
 * enter the value (with format hint, masked example, and last-4
 * preview) and submit.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  TAX_ID_REGISTRY,
  type PublicTaxIdKind,
  toPublicKind,
  validateAndNormalizeTaxId,
  maskLast4,
} from "@/lib/tax-id-registry";

interface AddResponse {
  item?: { id: string; last4: string };
  error?: string;
}

const REGISTRY_PUBLIC: PublicTaxIdKind[] = TAX_ID_REGISTRY.map(toPublicKind);

export default function AddTaxIdPage() {
  const router = useRouter();
  const [jurisdiction, setJurisdiction] = useState("");
  const [identifierType, setIdentifierType] = useState("");
  const [value, setValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supported = useMemo(
    () => REGISTRY_PUBLIC.filter((k) => k.jurisdiction === jurisdiction),
    [jurisdiction],
  );

  const kind = useMemo(
    () => supported.find((k) => k.identifierType === identifierType),
    [supported, identifierType],
  );

  // Reset identifier type when jurisdiction changes.
  useEffect(() => {
    setIdentifierType("");
  }, [jurisdiction]);

  // Client-side preview of the masked last-4.
  const preview = useMemo(() => {
    if (!kind) return null;
    if (!value) return null;
    const v = validateAndNormalizeTaxId(jurisdiction, identifierType, value);
    if (!v.ok) return { ok: false as const, error: v.error };
    return { ok: true as const, last4: maskLast4(v.normalized) };
  }, [kind, jurisdiction, identifierType, value]);

  async function submit() {
    if (!kind) return;
    setSubmitting(true);
    setError(null);
    try {
      const r = await fetch("/api/tax-ids", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jurisdiction, identifierType, value }),
      });
      const json = (await r.json()) as AddResponse;
      if (!r.ok) {
        setError(json.error ?? "Failed to add tax ID");
        return;
      }
      router.push("/tax-ids");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setSubmitting(false);
    }
  }

  const jurisdictions = Array.from(
    new Set(REGISTRY_PUBLIC.map((k) => k.jurisdiction)),
  ).sort();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
          Add a tax identifier
        </h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          The value is encrypted at rest and only the last 4 characters will
          ever be shown back to you. Removing the row also removes the
          encrypted value.
        </p>
      </header>

      <div className="card space-y-4">
        <div>
          <label className="label" htmlFor="jurisdiction">
            Jurisdiction
          </label>
          <select
            id="jurisdiction"
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value)}
            className="input mt-1"
          >
            <option value="">Select a country</option>
            {jurisdictions.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
        </div>

        {supported.length > 0 && (
          <div>
            <label className="label" htmlFor="identifierType">
              Identifier type
            </label>
            <select
              id="identifierType"
              value={identifierType}
              onChange={(e) => setIdentifierType(e.target.value)}
              className="input mt-1"
            >
              <option value="">Select an identifier</option>
              {supported.map((k) => (
                <option key={k.identifierType} value={k.identifierType}>
                  {k.displayName} ({k.identifierType})
                </option>
              ))}
            </select>
          </div>
        )}

        {kind && (
          <div>
            <label className="label" htmlFor="value">
              {kind.displayName}
            </label>
            <input
              id="value"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={kind.exampleMasked}
              maxLength={kind.maxRawLength}
              className="input mt-1 font-mono"
              autoComplete="off"
              inputMode={kind.individual ? "text" : "text"}
            />
            <p className="mt-1 text-xs text-gray-500">
              Format: <span className="font-mono">{kind.formatHint}</span>.{" "}
              {kind.description}
            </p>
            {preview?.ok === false && (
              <p className="mt-1 text-xs text-red-700">{preview.error}</p>
            )}
            {preview?.ok === true && (
              <p className="mt-1 text-xs text-green-700">
                Will be stored as <span className="font-mono">{preview.last4}</span>
              </p>
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!kind || !value || preview?.ok === false || submitting}
            className="btn-primary"
          >
            {submitting ? "Saving..." : "Save"}
          </button>
          <Link href="/tax-ids" className="btn-secondary">
            Cancel
          </Link>
        </div>

        {error && (
          <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
