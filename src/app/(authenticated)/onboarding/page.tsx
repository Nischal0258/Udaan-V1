"use client";
/**
 * Onboarding wizard.
 *
 * Four steps:
 *   1. Academics — current level, institution, graduation year, GPA
 *   2. Target countries + intended program type
 *   3. Budget (in INR, optional) + preferred intake
 *   4. English test (optional) + review/submit
 *
 * Each step validates locally and only progresses if valid. On submit,
 * POSTs to /api/profile/onboarding, which records a profile_storage
 * consent and flips onboarding_completed to true. Redirects to /dashboard.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ENGLISH_TEST_TYPES,
  type EnglishTestType,
} from "@/lib/schemas/profile";

type Step = 1 | 2 | 3 | 4;

interface FormState {
  currentEducationLevel: string;
  currentInstitution: string;
  graduationYear: string;
  gpa: string;
  targetCountries: string;
  intendedProgramType: string;
  budgetInr: string;
  preferredIntake: string;
  englishTestType: "" | EnglishTestType;
  englishTestScore: string;
  englishTestDate: string;
  englishTestExpiry: string;
}

const initial: FormState = {
  currentEducationLevel: "",
  currentInstitution: "",
  graduationYear: "",
  gpa: "",
  targetCountries: "",
  intendedProgramType: "",
  budgetInr: "",
  preferredIntake: "",
  englishTestType: "",
  englishTestScore: "",
  englishTestDate: "",
  englishTestExpiry: "",
};

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState<FormState>(initial);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function next() {
    setError(null);
    const local = validateStep(step, form);
    if (local) {
      setError(local);
      return;
    }
    setStep((s) => (s + 1) as Step);
  }
  function back() {
    setError(null);
    setStep((s) => (s - 1) as Step);
  }

  async function submit() {
    setError(null);
    const local = validateStep(4, form);
    if (local) {
      setError(local);
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        currentEducationLevel: form.currentEducationLevel,
        currentInstitution: form.currentInstitution,
        graduationYear: form.graduationYear ? Number(form.graduationYear) : null,
        gpa: form.gpa ? Number(form.gpa) : null,
        targetCountries: form.targetCountries
          .split(",")
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean),
        intendedProgramType: form.intendedProgramType,
        budgetInr: form.budgetInr ? Number(form.budgetInr) : null,
        preferredIntake: form.preferredIntake,
        englishTest:
          form.englishTestType && form.englishTestScore
            ? {
                type: form.englishTestType as EnglishTestType,
                score: Number(form.englishTestScore),
                date: form.englishTestDate,
                expiry: form.englishTestExpiry,
              }
            : null,
      };
      const r = await fetch("/api/profile/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Failed to save profile");
        setSubmitting(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
        Set up your profile
      </h1>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
        Four short steps. You can edit any of this later.
      </p>

      <ol className="mt-6 flex items-center gap-2 text-xs" aria-label="Steps">
        {[1, 2, 3, 4].map((n) => (
          <li key={n} className="flex items-center gap-2">
            <span
              className={
                "inline-flex h-6 w-6 items-center justify-center rounded-full font-semibold " +
                (n <= step
                  ? "bg-brand-600 text-white"
                  : "bg-gray-200 text-gray-600 dark:bg-gray-800 dark:text-gray-400")
              }
              aria-current={n === step ? "step" : undefined}
            >
              {n}
            </span>
            <span className={n === step ? "font-medium text-gray-900 dark:text-white" : "text-gray-500"}>
              {LABEL[n - 1]}
            </span>
            {n < 4 && <span aria-hidden="true" className="text-gray-300">|</span>}
          </li>
        ))}
      </ol>

      {error && (
        <div className="mt-6 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="mt-6 card">
        {step === 1 && (
          <Step1 form={form} set={set} />
        )}
        {step === 2 && (
          <Step2 form={form} set={set} />
        )}
        {step === 3 && (
          <Step3 form={form} set={set} />
        )}
        {step === 4 && (
          <Step4 form={form} set={set} />
        )}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={back}
          disabled={step === 1}
          className="btn-secondary disabled:opacity-50"
        >
          Back
        </button>
        {step < 4 ? (
          <button type="button" onClick={next} className="btn-primary">
            Continue
          </button>
        ) : (
          <button type="button" onClick={submit} disabled={submitting} className="btn-primary">
            {submitting ? "Saving..." : "Finish setup"}
          </button>
        )}
      </div>
    </div>
  );
}

const LABEL = ["Academics", "Goals", "Budget & intake", "English test & review"];

function validateStep(step: Step, f: FormState): string | null {
  if (step === 1) {
    if (!f.currentEducationLevel.trim()) return "Tell us your current education level";
    if (!f.currentInstitution.trim()) return "Tell us your current institution";
    const g = f.gpa ? Number(f.gpa) : null;
    if (g !== null && (Number.isNaN(g) || g < 0 || g > 10)) return "GPA must be between 0 and 10";
    const gy = f.graduationYear ? Number(f.graduationYear) : null;
    if (gy !== null && (Number.isNaN(gy) || gy < 1990 || gy > 2100)) {
      return "Graduation year must be between 1990 and 2100";
    }
    return null;
  }
  if (step === 2) {
    const countries = f.targetCountries
      .split(",")
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);
    if (countries.length === 0) return "Pick at least one target country (use 2-letter codes)";
    if (countries.some((c) => !/^[A-Z]{2}$/.test(c))) return "Country codes must be 2 uppercase letters (e.g. US, UK, DE)";
    if (!f.intendedProgramType) return "Choose the program type you want";
    return null;
  }
  if (step === 3) {
    if (f.budgetInr) {
      const b = Number(f.budgetInr);
      if (Number.isNaN(b) || b < 0) return "Budget must be a positive number";
    }
    if (!f.preferredIntake.trim()) return "Tell us your preferred intake (e.g. Fall 2027)";
    return null;
  }
  if (step === 4) {
    if (!f.englishTestType) return null; // English test is optional.
    if (!f.englishTestScore) return "Add your test score";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.englishTestDate)) return "Test date must be YYYY-MM-DD";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.englishTestExpiry)) return "Test expiry must be YYYY-MM-DD";
    return null;
  }
  return null;
}

function Step1({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Academics</h2>
      <div>
        <label className="label" htmlFor="currentEducationLevel">
          Current level
        </label>
        <input
          id="currentEducationLevel"
          className="input mt-1"
          placeholder="e.g. B.Tech CSE, 3rd year"
          value={form.currentEducationLevel}
          onChange={(e) => set("currentEducationLevel", e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="currentInstitution">
          Current institution
        </label>
        <input
          id="currentInstitution"
          className="input mt-1"
          placeholder="e.g. IIT Delhi"
          value={form.currentInstitution}
          onChange={(e) => set("currentInstitution", e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="graduationYear">
            Graduation year
          </label>
          <input
            id="graduationYear"
            className="input mt-1"
            inputMode="numeric"
            placeholder="e.g. 2027"
            value={form.graduationYear}
            onChange={(e) => set("graduationYear", e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="gpa">
            GPA (0 - 10)
          </label>
          <input
            id="gpa"
            className="input mt-1"
            inputMode="decimal"
            placeholder="e.g. 8.4"
            value={form.gpa}
            onChange={(e) => set("gpa", e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}

function Step2({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Goals</h2>
      <div>
        <label className="label" htmlFor="targetCountries">
          Target countries (ISO codes, comma separated)
        </label>
        <input
          id="targetCountries"
          className="input mt-1"
          placeholder="US, UK, DE"
          value={form.targetCountries}
          onChange={(e) => set("targetCountries", e.target.value)}
        />
        <p className="mt-1 text-xs text-gray-500">
          Two-letter codes. Examples: US, UK, DE, IE, CA, AU, NL, SG.
        </p>
      </div>
      <div>
        <label className="label" htmlFor="intendedProgramType">
          Intended program type
        </label>
        <select
          id="intendedProgramType"
          className="input mt-1"
          value={form.intendedProgramType}
          onChange={(e) => set("intendedProgramType", e.target.value)}
        >
          <option value="">Pick one...</option>
          <option value="undergraduate">Undergraduate</option>
          <option value="masters">Masters</option>
          <option value="mba">MBA</option>
          <option value="phd">PhD</option>
          <option value="professional">Professional certification</option>
          <option value="scholarship">Scholarship</option>
          <option value="internship">Internship</option>
          <option value="other">Other</option>
        </select>
      </div>
    </div>
  );
}

function Step3({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Budget & intake</h2>
      <div>
        <label className="label" htmlFor="budgetInr">
          Annual budget in INR (optional)
        </label>
        <input
          id="budgetInr"
          className="input mt-1"
          inputMode="numeric"
          placeholder="e.g. 1500000 for 15 LPA"
          value={form.budgetInr}
          onChange={(e) => set("budgetInr", e.target.value)}
        />
        <p className="mt-1 text-xs text-gray-500">Leave blank if you are not sure yet.</p>
      </div>
      <div>
        <label className="label" htmlFor="preferredIntake">
          Preferred intake
        </label>
        <input
          id="preferredIntake"
          className="input mt-1"
          placeholder="e.g. Fall 2027"
          value={form.preferredIntake}
          onChange={(e) => set("preferredIntake", e.target.value)}
        />
      </div>
    </div>
  );
}

function Step4({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">English test (optional) &amp; review</h2>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="englishTestType">
            Test
          </label>
          <select
            id="englishTestType"
            className="input mt-1"
            value={form.englishTestType}
            onChange={(e) => set("englishTestType", e.target.value as FormState["englishTestType"])}
          >
            <option value="">No test yet</option>
            {ENGLISH_TEST_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="englishTestScore">
            Score
          </label>
          <input
            id="englishTestScore"
            className="input mt-1"
            inputMode="decimal"
            value={form.englishTestScore}
            onChange={(e) => set("englishTestScore", e.target.value)}
            disabled={!form.englishTestType}
          />
        </div>
        <div>
          <label className="label" htmlFor="englishTestDate">
            Date taken
          </label>
          <input
            id="englishTestDate"
            className="input mt-1"
            placeholder="YYYY-MM-DD"
            value={form.englishTestDate}
            onChange={(e) => set("englishTestDate", e.target.value)}
            disabled={!form.englishTestType}
          />
        </div>
        <div>
          <label className="label" htmlFor="englishTestExpiry">
            Expiry
          </label>
          <input
            id="englishTestExpiry"
            className="input mt-1"
            placeholder="YYYY-MM-DD"
            value={form.englishTestExpiry}
            onChange={(e) => set("englishTestExpiry", e.target.value)}
            disabled={!form.englishTestType}
          />
        </div>
      </div>
      <div className="mt-6 rounded-md bg-gray-50 p-4 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200">
        <p className="font-medium">Review</p>
        <ul className="mt-2 list-inside list-disc space-y-1 text-xs">
          <li>{form.currentEducationLevel || "..."} at {form.currentInstitution || "..."}</li>
          <li>Targeting: {form.targetCountries || "..."}</li>
          <li>Program type: {form.intendedProgramType || "..."}</li>
          <li>Budget: {form.budgetInr ? `INR ${form.budgetInr}` : "not set"}</li>
          <li>Intake: {form.preferredIntake || "..."}</li>
        </ul>
      </div>
    </div>
  );
}
