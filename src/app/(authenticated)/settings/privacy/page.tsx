/**
 * /settings/privacy — the user-facing DPDPA rights surface.
 *
 * Lets the principal:
 *   - Export their personal data (right to portability)
 *   - Correct their profile fields (right to correction)
 *   - Delete their account with a 30-day grace period
 *   - Withdraw consent for any purpose, or all of them
 *   - File a grievance
 *   - Manage nominees
 */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface Nominee {
  id: string;
  full_name: string;
  relationship: string;
  email: string | null;
  phone: string | null;
  permissions: string[];
  is_active: boolean;
  verified_at: string | null;
  created_at: string;
}

interface Grievance {
  id: string;
  subject: string;
  category: string;
  status: string;
  created_at: string;
  resolution_note: string | null;
}

interface CurrentConsent {
  purpose: string;
  granted: boolean;
  policy_version: string;
  updated_at: string;
}

type Tab = "export" | "correct" | "delete" | "consent" | "grievance" | "nominee";

const CONSENT_PURPOSES = [
  { id: "account_creation", label: "Account creation & login" },
  { id: "profile_storage", label: "Profile storage (so we can recommend opportunities)" },
  { id: "mentor_chat_memory", label: "AI mentor memory" },
  { id: "document_storage", label: "Document storage (Digilocker)" },
  { id: "marketing_emails", label: "Marketing emails" },
  { id: "analytics", label: "Anonymous analytics" },
  { id: "third_party_sharing", label: "Sharing with partner universities/employers" },
];

const NOMINEE_PERMISSIONS = [
  { id: "read_profile", label: "Read profile" },
  { id: "request_export", label: "Request data export" },
  { id: "request_correction", label: "Request data correction" },
  { id: "file_grievance", label: "File a grievance" },
];

export default function PrivacySettingsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("export");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Common
  const [consents, setConsents] = useState<CurrentConsent[]>([]);
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [nominees, setNominees] = useState<Nominee[]>([]);

  // Correction
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [gpa, setGpa] = useState("");

  // Grievance
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("other");
  const [contactEmail, setContactEmail] = useState("");

  // Nominee
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeRelationship, setNomineeRelationship] = useState("parent");
  const [nomineeEmail, setNomineeEmail] = useState("");
  const [nomineePhone, setNomineePhone] = useState("");
  const [nomineePermissions, setNomineePermissions] = useState<string[]>([]);

  useEffect(() => {
    refreshGrievances();
    refreshNominees();
    refreshConsents();
  }, []);

  async function refreshGrievances() {
    try {
      const r = await fetch("/api/dpdpa/grievance", { cache: "no-store" });
      const j = (await r.json()) as { grievances: Grievance[] };
      setGrievances(j.grievances ?? []);
    } catch {
      /* ignore */
    }
  }
  async function refreshNominees() {
    try {
      const r = await fetch("/api/dpdpa/nominee", { cache: "no-store" });
      const j = (await r.json()) as { nominees: Nominee[] };
      setNominees(j.nominees ?? []);
    } catch {
      /* ignore */
    }
  }
  async function refreshConsents() {
    try {
      const r = await fetch("/api/profile/consents", { cache: "no-store" });
      if (r.ok) {
        const j = (await r.json()) as { consents: CurrentConsent[] };
        setConsents(j.consents ?? []);
      }
    } catch {
      /* ignore */
    }
  }

  function clearMsg() {
    setError(null);
    setSuccess(null);
  }

  async function callApi(path: string, init?: RequestInit) {
    setLoading(true);
    clearMsg();
    try {
      const r = await fetch(path, {
        ...init,
        headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      });
      const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
      if (!r.ok) {
        setError((j.error as string) ?? `HTTP ${r.status}`);
        return null;
      }
      return j;
    } finally {
      setLoading(false);
    }
  }

  async function handleExport() {
    const j = await callApi("/api/dpdpa/export", { method: "GET" });
    if (j) {
      // The server returns a Content-Disposition with filename; we just
      // need to know the export was successful and the audit row was
      // written. The download is handled by the browser.
      setSuccess("Export prepared. The file will be downloaded by your browser.");
    }
  }

  async function handleCorrect() {
    const corrections: Array<{ field: string; value: string }> = [];
    if (fullName.trim()) corrections.push({ field: "user.full_name", value: fullName.trim() });
    if (bio.trim()) corrections.push({ field: "profile.bio", value: bio.trim() });
    if (graduationYear.trim()) corrections.push({ field: "profile.graduation_year", value: graduationYear.trim() });
    if (gpa.trim()) corrections.push({ field: "profile.gpa", value: gpa.trim() });
    if (corrections.length === 0) {
      setError("Enter at least one field to correct.");
      return;
    }
    const j = await callApi("/api/dpdpa/correct", {
      method: "POST",
      body: JSON.stringify({ corrections }),
    });
    if (j) {
      setSuccess(`Applied ${(j as { applied: unknown[] }).applied.length} correction(s).`);
      setFullName("");
      setBio("");
      setGraduationYear("");
      setGpa("");
    }
  }

  async function handleDelete() {
    if (!confirm("This schedules your account for permanent deletion in 30 days. Continue?")) return;
    const j = await callApi("/api/dpdpa/delete", {
      method: "POST",
      body: JSON.stringify({
        reason: "user_request",
        acknowledgedGracePeriod: true,
      }),
    });
    if (j) {
      setSuccess("Account scheduled for deletion. You can sign in again within 30 days to cancel.");
      setTimeout(() => router.push("/signup"), 2000);
    }
  }

  async function handleWithdraw(purpose: string) {
    const j = await callApi("/api/dpdpa/consent/withdraw", {
      method: "POST",
      body: JSON.stringify({ purpose }),
    });
    if (j) {
      setSuccess(`Withdrew: ${(j as { withdrawn: { purpose: string }[] }).withdrawn.map((w) => w.purpose).join(", ")}`);
      refreshConsents();
    }
  }

  async function handleFileGrievance() {
    if (subject.length < 5 || body.length < 10) {
      setError("Subject must be at least 5 characters; body at least 10 characters.");
      return;
    }
    const j = await callApi("/api/dpdpa/grievance", {
      method: "POST",
      body: JSON.stringify({ subject, body, category, contactEmail: contactEmail || undefined }),
    });
    if (j) {
      setSuccess("Grievance filed. The platform team will respond within 30 days.");
      setSubject("");
      setBody("");
      setCategory("other");
      setContactEmail("");
      refreshGrievances();
    }
  }

  async function handleAddNominee() {
    if (!nomineeName.trim()) {
      setError("Nominee name is required.");
      return;
    }
    const j = await callApi("/api/dpdpa/nominee", {
      method: "POST",
      body: JSON.stringify({
        fullName: nomineeName,
        relationship: nomineeRelationship,
        email: nomineeEmail || undefined,
        phone: nomineePhone || undefined,
        permissions: nomineePermissions,
      }),
    });
    if (j) {
      setSuccess("Nominee added.");
      setNomineeName("");
      setNomineeEmail("");
      setNomineePhone("");
      setNomineePermissions([]);
      refreshNominees();
    }
  }

  async function handleDeleteNominee(id: string) {
    if (!confirm("Remove this nominee?")) return;
    const j = await callApi(`/api/dpdpa/nominee?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (j) {
      setSuccess("Nominee removed.");
      refreshNominees();
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Privacy & data rights</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          The Digital Personal Data Protection Act (DPDPA), 2023 grants every data principal a
          set of rights over their personal data. You can exercise them here.
        </p>
      </div>

      {error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-200">
          {success}
        </p>
      )}

      <div className="border-b border-gray-200 dark:border-gray-800">
        <nav aria-label="Privacy sections" className="-mb-px flex flex-wrap gap-1">
          {(
            [
              { id: "export", label: "Export data" },
              { id: "correct", label: "Correct data" },
              { id: "delete", label: "Delete account" },
              { id: "consent", label: "Withdraw consent" },
              { id: "grievance", label: "File a grievance" },
              { id: "nominee", label: "Nominees" },
            ] as { id: Tab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                clearMsg();
              }}
              className={
                "border-b-2 px-3 py-2 text-sm font-medium " +
                (tab === t.id
                  ? "border-brand-600 text-brand-700 dark:text-brand-300"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300")
              }
              aria-current={tab === t.id ? "page" : undefined}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {tab === "export" && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Export your data</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Download a JSON file containing every piece of personal data we hold about you:
            profile, consents, applications, digilocker metadata, tax-identifier metadata
            (last-4 only), agent memory keys, audit log tail, grievances, and nominees.
            Encrypted values (Aadhaar, PAN, tax IDs) are not included; you already own them.
          </p>
          <button
            type="button"
            onClick={handleExport}
            disabled={loading}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? "Preparing…" : "Download my data"}
          </button>
        </section>
      )}

      {tab === "correct" && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Correct your data</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Submit a correction. We will write a `data_correction_applied` audit row with both
            the previous and new values.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="block text-xs font-medium text-gray-500">Full name</span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-gray-500">Graduation year</span>
              <input
                type="number"
                min={1950}
                max={2100}
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
            <label className="text-sm sm:col-span-2">
              <span className="block text-xs font-medium text-gray-500">Bio</span>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-gray-500">GPA (0–10)</span>
              <input
                type="number"
                step="0.01"
                min={0}
                max={10}
                value={gpa}
                onChange={(e) => setGpa(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={handleCorrect}
            disabled={loading}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? "Submitting…" : "Apply corrections"}
          </button>
        </section>
      )}

      {tab === "delete" && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Delete your account</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            We will soft-delete your account immediately and hard-purge every record after a
            <strong> 30-day grace period</strong>. During the grace period you can sign in
            again to cancel. After 30 days the purge is irreversible.
          </p>
          <button
            type="button"
            onClick={handleDelete}
            disabled={loading}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            {loading ? "Scheduling…" : "Schedule account deletion"}
          </button>
        </section>
      )}

      {tab === "consent" && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Withdraw consent</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Withdrawing consent is reversible — you can re-grant any purpose at any time. We
            log every withdrawal in the audit trail.
          </p>
          <ul className="space-y-2 text-sm">
            {CONSENT_PURPOSES.map((p) => (
              <li key={p.id} className="flex items-center justify-between rounded border border-gray-200 bg-white px-3 py-2 dark:border-gray-800 dark:bg-gray-950">
                <div>
                  <div className="font-medium">{p.label}</div>
                  <div className="text-xs text-gray-500">
                    Status: {consents.find((c) => c.purpose === p.id)?.granted ? "Granted" : "Withdrawn"}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading || !consents.find((c) => c.purpose === p.id)?.granted}
                  onClick={() => handleWithdraw(p.id)}
                  className="rounded border border-gray-300 px-2 py-1 text-xs hover:bg-gray-100 disabled:opacity-50 dark:border-gray-700 dark:hover:bg-gray-900"
                >
                  Withdraw
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => handleWithdraw("all")}
            disabled={loading}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            Withdraw ALL consents
          </button>
        </section>
      )}

      {tab === "grievance" && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">File a grievance</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            We acknowledge every grievance within 7 days and resolve within 30 days as required
            by DPDPA §14.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">
              <span className="block text-xs font-medium text-gray-500">Subject (5–200 chars)</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={200}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-gray-500">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              >
                <option value="data_export">Data export</option>
                <option value="data_correction">Data correction</option>
                <option value="data_deletion">Data deletion</option>
                <option value="consent_withdrawal">Consent withdrawal</option>
                <option value="unauthorized_access">Unauthorized access</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-gray-500">Contact email (optional)</span>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
            <label className="text-sm sm:col-span-2">
              <span className="block text-xs font-medium text-gray-500">Grievance (10–4000 chars)</span>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={6}
                maxLength={4000}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={handleFileGrievance}
            disabled={loading}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? "Filing…" : "File grievance"}
          </button>

          {grievances.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold">Your past grievances</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {grievances.map((g) => (
                  <li key={g.id} className="rounded border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-gray-950">
                    <div className="font-medium">{g.subject}</div>
                    <div className="text-xs text-gray-500">
                      {g.category} · {g.status} · {new Date(g.created_at).toLocaleString()}
                    </div>
                    {g.resolution_note && (
                      <div className="mt-1 text-xs">Resolution: {g.resolution_note}</div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {tab === "nominee" && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Nominees</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            A nominee can act on your behalf for the permissions you grant. DPDPA §18
            enshrines this right; we keep the nominee register on your behalf.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="block text-xs font-medium text-gray-500">Full name</span>
              <input
                type="text"
                value={nomineeName}
                onChange={(e) => setNomineeName(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-gray-500">Relationship</span>
              <select
                value={nomineeRelationship}
                onChange={(e) => setNomineeRelationship(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              >
                <option value="parent">Parent</option>
                <option value="guardian">Guardian</option>
                <option value="spouse">Spouse</option>
                <option value="sibling">Sibling</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-gray-500">Email (optional)</span>
              <input
                type="email"
                value={nomineeEmail}
                onChange={(e) => setNomineeEmail(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-gray-500">Phone (optional)</span>
              <input
                type="tel"
                value={nomineePhone}
                onChange={(e) => setNomineePhone(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
            <fieldset className="text-sm sm:col-span-2">
              <legend className="text-xs font-medium text-gray-500">Permissions</legend>
              <div className="mt-1 flex flex-wrap gap-3">
                {NOMINEE_PERMISSIONS.map((p) => (
                  <label key={p.id} className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={nomineePermissions.includes(p.id)}
                      onChange={(e) => {
                        setNomineePermissions((prev) =>
                          e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id),
                        );
                      }}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <button
            type="button"
            onClick={handleAddNominee}
            disabled={loading}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? "Saving…" : "Add nominee"}
          </button>

          {nominees.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold">Active nominees</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {nominees.map((n) => (
                  <li key={n.id} className="flex items-center justify-between rounded border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-gray-950">
                    <div>
                      <div className="font-medium">{n.full_name} <span className="text-xs text-gray-500">({n.relationship})</span></div>
                      <div className="text-xs text-gray-500">
                        {n.email ?? "—"} · {n.phone ?? "—"} · {n.permissions.join(", ") || "no permissions"}
                      </div>
                      <div className="text-xs text-gray-400">
                        Status: {n.is_active ? "active" : "inactive"} · {n.verified_at ? "verified" : "not verified"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteNominee(n.id)}
                      className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-200 dark:hover:bg-red-950"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
