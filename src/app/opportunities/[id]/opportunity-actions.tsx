"use client";
/**
 * Save / Apply actions for /opportunities/[id].
 *
 * Save: POST /api/applications with status=saved. Idempotent.
 * Apply: redirects to /opportunities/[id]/apply-redirect which records
 *        a click-through audit row and 302s to the external URL.
 *
 * If the user is not signed in, both buttons prompt to /signup.
 */
import { useEffect, useState } from "react";
import Link from "next/link";

interface Props {
  opportunityId: string;
  applicationUrl: string | null;
  status: string;
}

interface MeResponse {
  user?: { id: string; role: string };
  error?: string;
}

interface ApplicationResponse {
  application?: { id: string; status: string };
  error?: string;
}

export default function OpportunityActions({ opportunityId, applicationUrl, status }: Props) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch("/api/auth/me");
        const json = (await r.json()) as MeResponse;
        if (!cancelled) setMe(json);
      } catch {
        if (!cancelled) setMe({ error: "Network error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (status !== "published") {
    return (
      <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        This opportunity is not currently open for applications.
      </p>
    );
  }

  if (me === null) {
    return <p className="text-sm text-gray-500">Loading actions...</p>;
  }
  if (me.error || !me.user) {
    return (
      <div className="card space-y-2">
        <p className="text-sm text-gray-700 dark:text-gray-200">
          Sign in to save or apply to this opportunity.
        </p>
        <Link href="/signup" className="btn-primary inline-block">
          Sign in to apply
        </Link>
      </div>
    );
  }

  async function save() {
    setState("saving");
    setError(null);
    try {
      const r = await fetch("/api/applications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ opportunityId, status: "saved" }),
      });
      const json = (await r.json()) as ApplicationResponse;
      if (!r.ok) {
        setError(json.error ?? "Failed to save");
        setState("error");
        return;
      }
      setState("saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
      setState("error");
    }
  }

  return (
    <div className="card flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={save}
        disabled={state === "saving" || state === "saved"}
        className="btn-secondary"
      >
        {state === "saved" ? "Saved" : state === "saving" ? "Saving..." : "Save"}
      </button>
      {applicationUrl ? (
        <a
          href={`/opportunities/${opportunityId}/apply-redirect`}
          className="btn-primary"
          rel="noopener noreferrer"
        >
          Apply now
        </a>
      ) : (
        <span className="text-xs text-gray-500">No external link available</span>
      )}
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
