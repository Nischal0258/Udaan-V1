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
    <div className="flex flex-col h-full text-white space-y-6">
      <div>
        <h1 className="font-sans font-extrabold text-4xl md:text-6xl tracking-tight mb-2 text-white">Edit Profile</h1>
        <p className="mt-2 text-sm text-white/60 font-light">
          Changes are saved with a single click. Each save is recorded in your audit log.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">{error}</div>
      )}

      <div className="flex-1 space-y-6 bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-md overflow-y-auto custom-scrollbar">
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
        <div className="grid grid-cols-2 gap-4">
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
          <label className="block text-sm font-medium text-white/80 mb-2" htmlFor="intendedProgramType">
            Intended program type
          </label>
          <select
            id="intendedProgramType"
            className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-sm text-white outline-none focus:border-white/30 focus:ring-1 focus:ring-white/30 transition-all appearance-none"
            value={form.intendedProgramType ?? ""}
            onChange={(e) =>
              setForm({
                ...form,
                intendedProgramType: (e.target.value || null) as ProfileUpdateInput["intendedProgramType"],
              })
            }
          >
            <option value="" className="bg-slate-900">None</option>
            <option value="undergraduate" className="bg-slate-900">Undergraduate</option>
            <option value="masters" className="bg-slate-900">Masters</option>
            <option value="mba" className="bg-slate-900">MBA</option>
            <option value="phd" className="bg-slate-900">PhD</option>
            <option value="professional" className="bg-slate-900">Professional</option>
            <option value="scholarship" className="bg-slate-900">Scholarship</option>
            <option value="internship" className="bg-slate-900">Internship</option>
            <option value="other" className="bg-slate-900">Other</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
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
          <label className="block text-sm font-medium text-white/80 mb-2" htmlFor="bio">
            Short bio (optional)
          </label>
          <textarea
            id="bio"
            className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-sm text-white placeholder-white/30 outline-none focus:border-white/30 focus:ring-1 focus:ring-white/30 transition-all min-h-[120px]"
            value={form.bio ?? ""}
            onChange={(e) => setForm({ ...form, bio: e.target.value || null })}
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-6 pb-16 border-t border-white/10 mt-6">
        <button 
          onClick={save} 
          disabled={saving} 
          className="flex items-center justify-center rounded-full bg-white text-black px-8 py-3.5 text-sm font-bold transition-all hover:bg-gray-200 disabled:opacity-50 shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)]"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>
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
      <label className="block text-sm font-medium text-white/80 mb-2" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-sm text-white placeholder-white/30 outline-none focus:border-white/30 focus:ring-1 focus:ring-white/30 transition-all"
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
