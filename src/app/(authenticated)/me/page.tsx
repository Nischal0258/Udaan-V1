"use client";
/**
 * /me — view + edit the current user's profile.
 *
 * Loads the profile via /api/profile, presents an editable form, and
 * PATCHes it back via PUT /api/profile on save. Redirects to /onboarding
 * if the profile is incomplete (the wizard is the recommended path for
 * the first run; this page is for incremental edits).
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { profileUpdateSchema, type ProfileUpdateInput } from "@/lib/schemas/profile";

export default function MePage() {
  const router = useRouter();
  const [form, setForm] = useState<ProfileUpdateInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await fetch("/api/profile");
      const json = (await r.json()) as { profile?: Record<string, unknown> | null };
      if (!json.profile) {
        router.replace("/onboarding");
        return;
      }
      setForm(fromProfileRow(json.profile));
    })();
  }, [router]);

  async function save() {
    if (!form) return;
    setSaving(true);
    setError(null);
    try {
      const r = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Save failed");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setSaving(false);
    }
  }

  if (!form) {
    return <p className="text-sm text-gray-600">Loading your profile...</p>;
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Edit your profile</h1>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
        Changes are saved with a single click. Each save is recorded in your audit log.
      </p>

      {error && (
        <div className="mt-6 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>
      )}

      <div className="mt-6 card space-y-4">
        <Field
          label="Current education level"
          value={form.currentEducationLevel ?? ""}
          onChange={(v) => setForm({ ...form, currentEducationLevel: v || null })}
        />
        <Field
          label="Current institution"
          value={form.currentInstitution ?? ""}
          onChange={(v) => setForm({ ...form, currentInstitution: v || null })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Graduation year"
            value={form.graduationYear?.toString() ?? ""}
            onChange={(v) => setForm({ ...form, graduationYear: v ? Number(v) : null })}
            inputMode="numeric"
          />
          <Field
            label="GPA (0-10)"
            value={form.gpa?.toString() ?? ""}
            onChange={(v) => setForm({ ...form, gpa: v ? Number(v) : null })}
            inputMode="decimal"
          />
        </div>
        <Field
          label="Target countries (ISO codes, comma separated)"
          value={(form.targetCountries ?? []).join(", ")}
          onChange={(v) =>
            setForm({
              ...form,
              targetCountries: v
                .split(",")
                .map((c) => c.trim().toUpperCase())
                .filter((c) => /^[A-Z]{2}$/.test(c)),
            })
          }
        />
        <div>
          <label className="label" htmlFor="intendedProgramType">
            Intended program type
          </label>
          <select
            id="intendedProgramType"
            className="input mt-1"
            value={form.intendedProgramType ?? ""}
            onChange={(e) =>
              setForm({
                ...form,
                intendedProgramType: (e.target.value || null) as ProfileUpdateInput["intendedProgramType"],
              })
            }
          >
            <option value="">None</option>
            <option value="undergraduate">Undergraduate</option>
            <option value="masters">Masters</option>
            <option value="mba">MBA</option>
            <option value="phd">PhD</option>
            <option value="professional">Professional</option>
            <option value="scholarship">Scholarship</option>
            <option value="internship">Internship</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Annual budget (INR)"
            value={form.budgetInr?.toString() ?? ""}
            onChange={(v) => setForm({ ...form, budgetInr: v ? Number(v) : null })}
            inputMode="numeric"
          />
          <Field
            label="Preferred intake"
            value={form.preferredIntake ?? ""}
            onChange={(v) => setForm({ ...form, preferredIntake: v || null })}
          />
        </div>
        <div>
          <label className="label" htmlFor="bio">
            Short bio (optional)
          </label>
          <textarea
            id="bio"
            className="input mt-1 min-h-[100px]"
            value={form.bio ?? ""}
            onChange={(e) => setForm({ ...form, bio: e.target.value || null })}
          />
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button onClick={save} disabled={saving} className="btn-primary">
          {saving ? "Saving..." : "Save changes"}
        </button>
        <a href="/dashboard" className="text-sm text-gray-500 hover:text-gray-700">
          Back to dashboard
        </a>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  inputMode?: "numeric" | "decimal" | "text";
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input mt-1"
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function fromProfileRow(row: Record<string, unknown>): ProfileUpdateInput {
  const parsed = profileUpdateSchema.parse({
    targetCountries: row.target_countries,
    intendedProgramType: row.intended_program_type,
    budgetInr: row.budget_inr,
    currentEducationLevel: row.current_education_level,
    currentInstitution: row.current_institution,
    graduationYear: row.graduation_year,
    gpa: row.gpa,
    englishTest: row.english_test,
    workExperienceYears: row.work_experience_years,
    preferredIntake: row.preferred_intake,
    bio: row.bio,
    avatarUrl: row.avatar_url,
  });
  return parsed;
}
