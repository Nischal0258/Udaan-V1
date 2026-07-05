"use client";

/**
 * Signup form. Three steps:
 *   1. Enter phone, request OTP
 *   2. Enter OTP, verify
 *   3. Enter name + DOB, agree to consents, submit
 */
import { useState } from "react";
import { useRouter } from "next/navigation";

type Step = "phone" | "otp" | "profile" | "done";

interface SignupResult {
  isNew: boolean;
  user: { id: string; role: string; fullName: string | null; phone: string };
}

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const json = await r.json();
      if (!r.ok) {
        setError(json.error ?? "Failed to send OTP");
        return;
      }
      if (json.devOtp) setDevOtp(json.devOtp);
      setStep("otp");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, otp }),
      });
      const json = await r.json();
      if (!r.ok) {
        setError(json.error ?? "Verification failed");
        return;
      }
      setOtpToken(json.otpToken);
      setStep("profile");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          otpToken,
          fullName,
          dateOfBirth,
          policyVersion: "v1.0.0",
          consents: [
            { purpose: "account_creation", granted: policyAccepted },
            { purpose: "profile_storage", granted: policyAccepted },
            { purpose: "mentor_chat_memory", granted: policyAccepted },
            { purpose: "document_storage", granted: policyAccepted },
          ],
        }),
      });
      const json = (await r.json()) as { error?: string } & Partial<SignupResult>;
      if (!r.ok) {
        setError(json.error ?? "Signup failed");
        return;
      }
      setStep("done");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <h1 className="text-2xl font-semibold text-gray-900">Create your account</h1>
      <p className="mt-2 text-sm text-gray-600">
        Phone-only sign-in. No password needed. Your phone number is verified via a one-time code.
      </p>

      {error && (
        <div className="mt-6 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {step === "phone" && (
        <form onSubmit={handleRequestOtp} className="mt-8 space-y-4">
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700">
              Phone number
            </label>
            <input
              id="phone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="+91XXXXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !phone}
            className="w-full rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? "Sending..." : "Send OTP"}
          </button>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={handleVerifyOtp} className="mt-8 space-y-4">
          <p className="text-sm text-gray-700">
            We sent a 6-digit code to <span className="font-medium">{phone}</span>.
          </p>
          {devOtp && (
            <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <strong>Dev mode</strong>: OTP is <code className="font-mono">{devOtp}</code>. Set
              <code className="font-mono"> MSG91_AUTH_KEY </code> in <code>.env.local</code> for
              real SMS.
            </p>
          )}
          <div>
            <label htmlFor="otp" className="block text-sm font-medium text-gray-700">
              One-time code
            </label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              required
              minLength={4}
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <button
            type="submit"
            disabled={busy || otp.length < 4}
            className="w-full rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? "Verifying..." : "Verify"}
          </button>
          <button
            type="button"
            onClick={() => setStep("phone")}
            className="w-full text-sm text-gray-600 underline"
          >
            Use a different number
          </button>
        </form>
      )}

      {step === "profile" && (
        <form onSubmit={handleSignup} className="mt-8 space-y-4">
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-gray-700">
              Full name
            </label>
            <input
              id="fullName"
              type="text"
              required
              minLength={1}
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div>
            <label htmlFor="dob" className="block text-sm font-medium text-gray-700">
              Date of birth
            </label>
            <input
              id="dob"
              type="date"
              required
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
            <p className="mt-1 text-xs text-gray-500">
              Used to verify age. Under-18 users require parental consent.
            </p>
          </div>
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              required
              checked={policyAccepted}
              onChange={(e) => setPolicyAccepted(e.target.checked)}
              className="mt-1"
            />
            <span>
              I agree to the{" "}
              <a className="text-brand-700 underline" href="/legal/privacy">
                Privacy Policy
              </a>{" "}
              and{" "}
              <a className="text-brand-700 underline" href="/legal/terms">
                Terms of Service
              </a>
              . I consent to the processing of my personal data for the
              purposes described therein.
            </span>
          </label>
          <button
            type="submit"
            disabled={busy || !fullName || !dateOfBirth || !policyAccepted}
            className="w-full rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? "Creating account..." : "Create account"}
          </button>
        </form>
      )}

      {step === "done" && (
        <div className="mt-8 rounded-md border border-green-200 bg-green-50 p-6 text-sm text-green-800">
          <h2 className="text-base font-semibold">Account created</h2>
          <p className="mt-2">
            Welcome to Borderless Opportunities. Redirecting to your dashboard...
          </p>
          <a
            href="/dashboard"
            className="mt-4 inline-block rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Go to dashboard
          </a>
        </div>
      )}
    </main>
  );
}
