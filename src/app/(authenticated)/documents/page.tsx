"use client";
/**
 * Digilocker document management page.
 *
 * Flow:
 *   1. Show a list of currently-linked documents (redacted view).
 *   2. "Link a new document" opens the consent screen.
 *   3. Consent screen explains what is pulled, why, and asks for confirmation
 *      with a per-purpose reason.
 *   4. On confirm, calls POST /api/digilocker/fetch with the chosen docUri +
 *      docType + purpose + policyVersion. The route handles the actual fetch
 *      + consent write + persist.
 *   5. Each linked document has a "Revoke" button that calls DELETE.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DIGILOCKER_DOC_TYPES,
  type DigilockerDocSummary,
  type DigilockerDocType,
} from "@/lib/schemas/digilocker";

type Stage = "list" | "consent" | "fetching" | "error";

const SANDBOX_AVAILABLE: Array<{
  docUri: string;
  docType: DigilockerDocType;
  displayName: string;
}> = [
  {
    docUri: "in.gov.uidai-AADHAAR-DEMO-0000-0000",
    docType: "aadhaar",
    displayName: "Aadhaar Card",
  },
  {
    docUri: "in.gov.incometax-PAN-DEMO-AAAA-0000A",
    docType: "pan",
    displayName: "PAN Card",
  },
  {
    docUri: "in.gov.cbse-MARKSHEET-10TH-DEMO-0001",
    docType: "marksheet_10th",
    displayName: "10th Marksheet",
  },
];

const POLICY_VERSION = "v1.0.0";

export default function DocumentsPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("list");
  const [documents, setDocuments] = useState<DigilockerDocSummary[]>([]);
  const [selected, setSelected] = useState<typeof SANDBOX_AVAILABLE[number] | null>(null);
  const [purpose, setPurpose] = useState("profile_verification");
  const [error, setError] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await fetch("/api/auth/me");
      const json = (await r.json()) as { user?: { id: string } | null };
      if (!json.user) {
        router.replace("/signup");
        return;
      }
      setSignedIn(true);
      setAuthChecked(true);
      await refresh();
    })().catch(() => {
      router.replace("/signup");
    });
  }, [router]);

  async function refresh() {
    setError(null);
    try {
      const r = await fetch("/api/digilocker/documents");
      const json = (await r.json()) as { documents?: DigilockerDocSummary[]; error?: string };
      if (!r.ok) {
        setError(json.error ?? "Failed to load documents");
        return;
      }
      setDocuments(json.documents ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    }
  }

  function openConsent(doc: typeof SANDBOX_AVAILABLE[number]) {
    setSelected(doc);
    setStage("consent");
  }

  async function confirmFetch() {
    if (!selected) return;
    setStage("fetching");
    setError(null);
    try {
      const r = await fetch("/api/digilocker/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docUri: selected.docUri,
          docType: selected.docType,
          purpose,
          policyVersion: POLICY_VERSION,
        }),
      });
      const json = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Fetch failed");
        setStage("error");
        return;
      }
      setSelected(null);
      setStage("list");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
      setStage("error");
    }
  }

  async function revoke(id: string) {
    if (!window.confirm("Revoke this document? Your data will be deleted; the consent record is preserved.")) {
      return;
    }
    setError(null);
    try {
      const r = await fetch(`/api/digilocker/documents/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "user revoked from /documents" }),
      });
      const json = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Revoke failed");
        return;
      }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    }
  }

  if (!authChecked || !signedIn) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
        <p className="text-sm text-gray-600">Checking your session...</p>
      </main>
    );
  }

  if (stage === "consent" && selected) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="text-2xl font-semibold text-gray-900">
          Consent to link {selected.displayName}
        </h1>
        <div className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p>
            You are about to allow <strong>Borderless Opportunities</strong> to fetch
            your <strong>{selected.displayName}</strong> from Digilocker and store a
            verified copy for the purpose of verifying your profile.
          </p>
          <p className="mt-3">
            Your data is encrypted at rest, scoped to your account, and can be
            revoked at any time. Revocation deletes the stored document; the
            consent record itself is retained for legal proof of your decision.
          </p>
        </div>

        <label className="mt-6 block text-sm font-medium text-gray-700">
          Purpose
          <input
            type="text"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            required
          />
        </label>

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="mt-8 flex gap-3">
          <button
            onClick={confirmFetch}
            disabled={purpose.trim().length < 3}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Confirm and link
          </button>
          <button
            onClick={() => {
              setSelected(null);
              setStage("list");
            }}
            className="rounded-md border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-2xl font-semibold text-gray-900">Linked documents</h1>
      <p className="mt-2 text-sm text-gray-600">
        Verified copies of your identity and academic documents, pulled from
        Digilocker with your consent. Revoke at any time.
      </p>

      {error && (
        <div className="mt-6 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-base font-semibold text-gray-900">Currently linked</h2>
        {documents.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">No documents linked yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-gray-200 rounded-md border border-gray-200 bg-white">
            {documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p className="font-medium text-gray-900">
                    {labelForType(d.docType)}
                    {d.redacted.maskedId ? (
                      <span className="ml-2 text-gray-500">({d.redacted.maskedId})</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-gray-500">
                    Issuer: {d.issuer ?? "Unknown"} — fetched {new Date(d.fetchedAt).toLocaleDateString()}
                  </p>
                  {d.redacted.name && (
                    <p className="text-xs text-gray-500">Name on doc: {d.redacted.name}</p>
                  )}
                </div>
                <button
                  onClick={() => revoke(d.id)}
                  className="rounded-md border border-red-300 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-base font-semibold text-gray-900">Link a new document</h2>
        <p className="mt-1 text-xs text-gray-500">
          Dev sandbox: only the synthetic documents below are available. In
          production, this list is dynamic from Digilocker.
        </p>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SANDBOX_AVAILABLE.map((doc) => (
            <li key={doc.docUri}>
              <button
                onClick={() => openConsent(doc)}
                className="w-full rounded-md border border-gray-300 bg-white px-4 py-3 text-left text-sm hover:border-brand-500"
              >
                <p className="font-medium text-gray-900">{doc.displayName}</p>
                <p className="mt-1 text-xs text-gray-500">{doc.docUri}</p>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function labelForType(t: DigilockerDocType): string {
  // Cheap, locally-defined labels so we don't import the full schema.
  const found = DIGILOCKER_DOC_TYPES.find((x) => x === t);
  if (!found) return t;
  return found
    .split("_")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}
