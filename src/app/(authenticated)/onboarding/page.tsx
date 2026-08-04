"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  Briefcase,
  GraduationCap,
  Globe,
  Stethoscope,
  Building2,
  Code,
  Scale,
  Palette,
  Calculator,
} from "lucide-react";
import { ENGLISH_TEST_TYPES, type EnglishTestType } from "@/lib/schemas/profile";

type Step = 1 | 2 | 3 | 4 | 5;
type PrimaryGoal = "study_india" | "study_abroad" | "work_india" | "work_abroad" | "";

interface FormState {
  primary_goal: PrimaryGoal;
  fields_of_interest: string[];
  currentEducationLevel: string;
  currentInstitution: string;
  graduationYear: string;
  gpa: string;
  workExperienceYears: string;
  targetCountries: string;
  preferred_locations: string; // Stored as comma-separated in state, parsed to array
  budgetInr: number; // Slider value
  expected_salary: number; // Slider value
  expected_salary_currency: string;
  entrance_exams: string; // Comma-separated
  preferredIntake: string;
  englishTestType: "" | EnglishTestType;
  englishTestScore: string;
  englishTestDate: string;
  englishTestExpiry: string;
  intendedProgramType: string;
}

const initial: FormState = {
  primary_goal: "",
  fields_of_interest: [],
  currentEducationLevel: "",
  currentInstitution: "",
  graduationYear: "",
  gpa: "",
  workExperienceYears: "",
  targetCountries: "",
  preferred_locations: "",
  budgetInr: 1500000,
  expected_salary: 10,
  expected_salary_currency: "INR",
  entrance_exams: "",
  preferredIntake: "",
  englishTestType: "",
  englishTestScore: "",
  englishTestDate: "",
  englishTestExpiry: "",
  intendedProgramType: "other", // Defaulting to generic
};

const FIELDS_OF_INTEREST = [
  { id: "it_software", label: "IT & Software", icon: Code },
  { id: "business_mba", label: "Business / MBA", icon: Briefcase },
  { id: "medicine", label: "Medicine & Healthcare", icon: Stethoscope },
  { id: "engineering_mech", label: "Mechanical Eng", icon: Calculator },
  { id: "engineering_civil", label: "Civil Engineering", icon: Building2 },
  { id: "law", label: "Law", icon: Scale },
  { id: "design", label: "Design", icon: Palette },
  { id: "arts", label: "Arts & Humanities", icon: GraduationCap },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState<FormState>(initial);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleField(fieldId: string) {
    setForm((f) => {
      const exists = f.fields_of_interest.includes(fieldId);
      if (exists) {
        return { ...f, fields_of_interest: f.fields_of_interest.filter((id) => id !== fieldId) };
      } else {
        return { ...f, fields_of_interest: [...f.fields_of_interest, fieldId] };
      }
    });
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
    const local = validateStep(5, form);
    if (local) {
      setError(local);
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        primary_goal: form.primary_goal,
        fields_of_interest: form.fields_of_interest,
        currentEducationLevel: form.currentEducationLevel,
        currentInstitution: form.currentInstitution,
        graduationYear: form.graduationYear ? Number(form.graduationYear) : null,
        gpa: form.gpa ? Number(form.gpa) : null,
        targetCountries: form.targetCountries
          .split(",")
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean),
        preferred_locations: form.preferred_locations
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean),
        intendedProgramType: form.intendedProgramType,
        budgetInr: form.budgetInr ? Number(form.budgetInr) : null,
        expected_salary: form.expected_salary 
          ? (["study_abroad", "work_abroad"].includes(form.primary_goal) 
              ? Number(form.expected_salary) 
              : Number(form.expected_salary) * 100000) 
          : null,
        expected_salary_currency: form.expected_salary_currency,
        entrance_exams: form.entrance_exams
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean),
        preferredIntake: form.preferredIntake || "Undecided",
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

  const stepLabels = [
    "Your Goal",
    "Field of Interest",
    "Academics",
    "Locations & Financials",
    "Tests & Timeline",
  ];

  return (
    <div className="relative w-full h-full overflow-hidden bg-transparent font-sans flex flex-col items-center p-4 sm:p-8 md:p-12">
      {/* Liquid Background Elements */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-br from-indigo-500/30 to-purple-500/30 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] rounded-full bg-gradient-to-tl from-blue-500/20 to-teal-400/20 blur-[120px] pointer-events-none" />
      <div className="absolute top-[20%] right-[10%] w-[30%] h-[30%] rounded-full bg-gradient-to-tr from-rose-500/20 to-orange-400/20 blur-[100px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-3xl">
        <h1 className="text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70 tracking-tight text-center">
          Welcome aboard
        </h1>
        <p className="mt-3 text-center text-sm md:text-base text-white/60 font-medium">
          Let&apos;s tailor your experience. You can edit this anytime.
        </p>

        <ol className="mt-10 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs pb-4" aria-label="Steps">
          {[1, 2, 3, 4, 5].map((n) => (
            <li key={n} className="flex items-center gap-2 sm:gap-3">
              <span
                className={
                  "inline-flex h-8 w-8 items-center justify-center rounded-full font-bold transition-all duration-300 " +
                  (n === step
                    ? "bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.3)] scale-110"
                    : n < step
                    ? "bg-white/20 text-white backdrop-blur-sm border border-white/10"
                    : "bg-white/5 text-white/30 border border-white/5")
                }
                aria-current={n === step ? "step" : undefined}
              >
                {n}
              </span>
              <span className={"hidden sm:block transition-all duration-300 " + (n === step ? "font-semibold text-white" : n < step ? "text-white/70" : "text-white/30")}>
                {stepLabels[n - 1]}
              </span>
              {n < 5 && <span aria-hidden="true" className="text-white/10 ml-2 hidden sm:block">|</span>}
            </li>
          ))}
        </ol>

        {error && (
          <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 backdrop-blur-xl shadow-lg">
            {error}
          </div>
        )}

        <div className="mt-10 relative">
          {/* Subtle glow behind the card */}
          <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent blur-xl rounded-[2.5rem] pointer-events-none" />
          
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.98 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="relative bg-white/5 border border-white/10 rounded-[2.5rem] p-6 md:p-12 shadow-2xl backdrop-blur-2xl ring-1 ring-white/5"
            >
              {step === 1 && <Step1 form={form} set={set} />}
              {step === 2 && <Step2 form={form} toggleField={toggleField} />}
              {step === 3 && <Step3 form={form} set={set} />}
              {step === 4 && <Step4 form={form} set={set} />}
              {step === 5 && <Step5 form={form} set={set} />}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-10 flex items-center justify-between pb-20 relative z-10 w-full max-w-3xl">
          <button
            type="button"
            onClick={back}
            disabled={step === 1}
            className="px-6 md:px-8 py-3 rounded-full font-medium transition-all duration-300 text-white/70 bg-white/5 hover:bg-white/10 border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.1)] backdrop-blur-md disabled:opacity-30 disabled:pointer-events-none hover:text-white"
          >
            Back
          </button>
          {step < 5 ? (
            <button
              type="button"
              onClick={next}
              className="px-6 md:px-8 py-3 rounded-full font-bold transition-all duration-300 text-black bg-white hover:bg-gray-100 hover:scale-105 shadow-[0_0_30px_rgba(255,255,255,0.3)] disabled:opacity-50"
            >
              Next Step
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={submitting}
              className="px-6 md:px-8 py-3 rounded-full font-bold transition-all duration-300 text-white bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 hover:scale-105 shadow-[0_0_30px_rgba(79,70,229,0.4)] disabled:opacity-50 disabled:hover:scale-100"
            >
              {submitting ? "Saving..." : "Finish Setup"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function validateStep(step: Step, f: FormState): string | null {
  if (step === 1) {
    if (!f.primary_goal) return "Please select your primary goal to continue.";
    return null;
  }
  if (step === 2) {
    if (f.fields_of_interest.length === 0) return "Select at least one field of interest.";
    return null;
  }
  if (step === 3) {
    if (!f.currentEducationLevel.trim()) return "Tell us your current education level.";
    if (!f.currentInstitution.trim()) return "Tell us your current institution.";
    const g = f.gpa ? Number(f.gpa) : null;
    if (g !== null && (Number.isNaN(g) || g < 0 || g > 10)) return "GPA must be between 0 and 10.";
    const gy = f.graduationYear ? Number(f.graduationYear) : null;
    if (gy !== null && (Number.isNaN(gy) || gy < 1990 || gy > 2100)) {
      return "Graduation year must be between 1990 and 2100.";
    }
    return null;
  }
  if (step === 4) {
    const isAbroad = f.primary_goal === "study_abroad" || f.primary_goal === "work_abroad";
    if (isAbroad) {
      const countries = f.targetCountries
        .split(",")
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);
      if (countries.length === 0 && f.targetCountries.trim() !== "") return "Use 2-letter codes for countries.";
      if (countries.some((c) => !/^[A-Z]{2}$/.test(c))) return "Country codes must be 2 uppercase letters (e.g. US, UK).";
    }
    return null;
  }
  if (step === 5) {
    if (f.englishTestType && !f.englishTestScore) return "Add your test score if you selected a test type.";
    if (f.englishTestDate && !/^\d{4}-\d{2}-\d{2}$/.test(f.englishTestDate)) return "Test date must be YYYY-MM-DD";
    if (f.englishTestExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(f.englishTestExpiry)) return "Test expiry must be YYYY-MM-DD";
    return null;
  }
  return null;
}

// ----------------------------------------------------------------------
// Step Components
// ----------------------------------------------------------------------

function Step1({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  const options = [
    { id: "study_india", label: "Study in India", icon: GraduationCap, sub: "Universities, colleges, prep" },
    { id: "study_abroad", label: "Study Abroad", icon: Globe, sub: "International degrees & funding" },
    { id: "work_india", label: "Work in India", icon: Briefcase, sub: "Jobs & internships locally" },
    { id: "work_abroad", label: "Work Abroad", icon: MapPin, sub: "Global career opportunities" },
  ];

  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold tracking-tight text-white">What is your primary goal?</h2>
        <p className="text-sm text-white/60 mt-2">We will customize your dashboard based on this choice.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {options.map((opt) => {
          const active = form.primary_goal === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => set("primary_goal", opt.id as PrimaryGoal)}
              className={`relative flex flex-col items-center text-center p-6 rounded-2xl border transition-all duration-300 ${
                active
                  ? "border-white/40 bg-white/10 shadow-[0_0_15px_rgba(255,255,255,0.1)] scale-[1.02]"
                  : "border-white/5 bg-white/5 hover:border-white/20 hover:bg-white/10"
              }`}
            >
              <opt.icon size={32} className={`mb-3 transition-colors ${active ? "text-white" : "text-white/40"}`} />
              <span className={`font-bold transition-colors ${active ? "text-white" : "text-white/70"}`}>
                {opt.label}
              </span>
              <span className="text-xs text-white/50 mt-1">{opt.sub}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Step2({ form, toggleField }: { form: FormState; toggleField: (id: string) => void }) {
  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold tracking-tight text-white">Fields of Interest</h2>
        <p className="text-sm text-white/60 mt-2">Select the industries you are most passionate about.</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {FIELDS_OF_INTEREST.map((field) => {
          const active = form.fields_of_interest.includes(field.id);
          return (
            <button
              key={field.id}
              onClick={() => toggleField(field.id)}
              className={`flex flex-col items-center p-4 rounded-xl border transition-all duration-300 ${
                active
                  ? "border-white/40 bg-white/10 text-white shadow-[0_0_15px_rgba(255,255,255,0.1)] scale-105"
                  : "border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/20 text-white/60"
              }`}
            >
              <field.icon size={24} className="mb-2" />
              <span className="text-xs font-semibold text-center">{field.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Step3({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  const isWork = form.primary_goal?.startsWith("work");

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-white">Academics & Experience</h2>
        <p className="text-sm text-white/60 mt-2">Tell us where you are right now. You can update this later.</p>
      </div>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-semibold mb-1 text-white/90" htmlFor="currentEducationLevel">Current Level</label>
          <input
            id="currentEducationLevel"
            className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-white/30 outline-none text-white placeholder-white/30 transition-all focus:bg-white/10"
            placeholder="e.g. B.Tech CSE, 3rd year / High School"
            value={form.currentEducationLevel}
            onChange={(e) => set("currentEducationLevel", e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1 text-white/90" htmlFor="currentInstitution">Current Institution</label>
          <input
            id="currentInstitution"
            className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-white/30 outline-none text-white placeholder-white/30 transition-all focus:bg-white/10"
            placeholder="e.g. IIT Delhi, St. Xavier's"
            value={form.currentInstitution}
            onChange={(e) => set("currentInstitution", e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold mb-1 text-white/90" htmlFor="graduationYear">Graduation Year</label>
            <input
              id="graduationYear"
              className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-white/30 outline-none text-white placeholder-white/30 transition-all focus:bg-white/10"
              inputMode="numeric"
              placeholder="e.g. 2026"
              value={form.graduationYear}
              onChange={(e) => set("graduationYear", e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1 text-white/90" htmlFor="gpa">GPA / Percentage</label>
            <input
              id="gpa"
              className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-white/30 outline-none text-white placeholder-white/30 transition-all focus:bg-white/10"
              placeholder="e.g. 8.4"
              value={form.gpa}
              onChange={(e) => set("gpa", e.target.value)}
            />
          </div>
        </div>
        {isWork && (
          <div>
            <label className="block text-sm font-semibold mb-1 text-white/90" htmlFor="workExperienceYears">Work Experience (Years)</label>
            <input
              id="workExperienceYears"
              className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-white/30 outline-none text-white placeholder-white/30 transition-all focus:bg-white/10"
              inputMode="numeric"
              placeholder="e.g. 2"
              value={form.workExperienceYears}
              onChange={(e) => set("workExperienceYears", e.target.value)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Step4({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  const isAbroad = form.primary_goal === "study_abroad" || form.primary_goal === "work_abroad";
  const isWork = form.primary_goal?.startsWith("work");

  // Format currency
  const formatCurrency = (val: number, isLPA: boolean) => {
    if (isLPA) {
      if (val === 0) return "Not sure yet";
      if (val === 50) return "50+ LPA";
      return `₹${val} LPA`;
    } else {
      if (val === 0) return "Not sure yet";
      return `$${(val / 1000).toFixed(0)}k`;
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-white">Locations & Financials</h2>
        <p className="text-sm text-white/60 mt-2">Where do you want to be, and what is your budget or expectation?</p>
      </div>

      <div className="space-y-6">
        {isAbroad ? (
          <div>
            <label className="block text-sm font-semibold mb-1 text-white/90" htmlFor="targetCountries">Target Countries</label>
            <input
              id="targetCountries"
              className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-white/30 outline-none text-white placeholder-white/30 transition-all focus:bg-white/10"
              placeholder="e.g. US, UK, DE, SG"
              value={form.targetCountries}
              onChange={(e) => set("targetCountries", e.target.value)}
            />
            <p className="text-xs text-white/50 mt-1">Use 2-letter codes, comma separated.</p>
          </div>
        ) : (
          <div>
            <label className="block text-sm font-semibold mb-1 text-white/90" htmlFor="preferred_locations">Preferred Cities</label>
            <input
              id="preferred_locations"
              className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-white/30 outline-none text-white placeholder-white/30 transition-all focus:bg-white/10"
              placeholder="e.g. Bangalore, Hyderabad, Delhi NCR"
              value={form.preferred_locations}
              onChange={(e) => set("preferred_locations", e.target.value)}
            />
          </div>
        )}

        {/* Sliders */}
        {isWork ? (
          <div className="bg-white/5 rounded-2xl p-6 border border-white/10 shadow-inner">
            <label className="block text-sm font-semibold mb-4">
              Expected Salary: <span className="text-white font-bold ml-2">{
                !isAbroad ? formatCurrency(form.expected_salary, true) : formatCurrency(form.expected_salary, false)
              }</span>
            </label>
            <input
              type="range"
              min="0"
              max={!isAbroad ? "50" : "250000"}
              step={!isAbroad ? "1" : "5000"}
              value={form.expected_salary}
              onChange={(e) => set("expected_salary", Number(e.target.value))}
              className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <div className="flex justify-between text-xs text-white/50 mt-2 font-medium">
              <span>0</span>
              <span>{!isAbroad ? "50+ LPA" : "$250k+"}</span>
            </div>
          </div>
        ) : (
          <div className="bg-white/5 rounded-2xl p-6 border border-white/10 shadow-inner">
            <label className="block text-sm font-semibold mb-4">
              Annual Budget: <span className="text-white font-bold ml-2">{
                !isAbroad ? formatCurrency(form.budgetInr / 100000, true) : formatCurrency(form.budgetInr, false)
              }</span>
            </label>
            <input
              type="range"
              min="0"
              max={!isAbroad ? "5000000" : "150000"}
              step={!isAbroad ? "100000" : "5000"}
              value={form.budgetInr}
              onChange={(e) => set("budgetInr", Number(e.target.value))}
              className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <div className="flex justify-between text-xs text-white/50 mt-2 font-medium">
              <span>0</span>
              <span>{!isAbroad ? "50+ Lakhs" : "$150k+"}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Step5({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  const isStudyIndia = form.primary_goal === "study_india";
  const isStudyAbroad = form.primary_goal === "study_abroad";
  const isWork = form.primary_goal?.startsWith("work");

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-white">{isWork ? "Timeline & Availability" : "Tests & Timeline"}</h2>
        <p className="text-sm text-white/60 mt-2">{isWork ? "When can you start your next adventure?" : "Skip tests if you haven't taken any yet!"}</p>
      </div>

      <div className="space-y-6">
        {isStudyIndia && (
          <div className="bg-white/5 rounded-2xl p-5 border border-white/10 shadow-inner">
            <label className="block text-sm font-semibold mb-2 text-white/90" htmlFor="entrance_exams">Entrance Exams (Optional)</label>
            <input
              id="entrance_exams"
              className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/50 outline-none text-white placeholder-white/30 transition-all focus:bg-white/10"
              placeholder="e.g. JEE Main, NEET, CAT, CLAT"
              value={form.entrance_exams}
              onChange={(e) => set("entrance_exams", e.target.value)}
            />
            <p className="text-[10px] text-white/40 mt-2 uppercase tracking-wide">Comma separated</p>
          </div>
        )}

        {isStudyAbroad && (
          <div className="bg-white/5 rounded-2xl p-5 border border-white/10 shadow-inner">
            <h3 className="text-sm font-bold text-white mb-4">Language Proficiency</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1 text-white/70" htmlFor="englishTestType">English Test</label>
                <select
                  id="englishTestType"
                  className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/50 outline-none text-white transition-all focus:bg-white/10 appearance-none"
                  value={form.englishTestType}
                  onChange={(e) => set("englishTestType", e.target.value as FormState["englishTestType"])}
                >
                  <option value="" className="bg-gray-900 text-white">No test yet</option>
                  {ENGLISH_TEST_TYPES.map((t) => (
                    <option key={t} value={t} className="bg-gray-900 text-white">{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-white/70" htmlFor="englishTestScore">Score</label>
                <input
                  id="englishTestScore"
                  className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/50 outline-none disabled:opacity-30 text-white placeholder-white/30 transition-all focus:bg-white/10"
                  inputMode="decimal"
                  placeholder="e.g. 7.5"
                  value={form.englishTestScore}
                  onChange={(e) => set("englishTestScore", e.target.value)}
                  disabled={!form.englishTestType}
                />
              </div>
            </div>
          </div>
        )}

        <div className="bg-white/5 rounded-2xl p-5 border border-white/10 shadow-inner relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none translate-x-1/2 -translate-y-1/2"></div>
          
          <label className="block text-sm font-semibold mb-2 text-white/90" htmlFor="preferredIntake">
            {isWork ? "Availability / Notice Period" : "Preferred Start Date"}
          </label>
          <input
            id="preferredIntake"
            className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/50 outline-none text-white placeholder-white/30 transition-all shadow-inner relative z-10"
            placeholder={isWork ? "e.g. Immediate, 30 days notice" : "e.g. Fall 2027, or 'Immediate'"}
            value={form.preferredIntake}
            onChange={(e) => set("preferredIntake", e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
