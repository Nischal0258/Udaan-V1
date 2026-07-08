"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Logo from "@/components/Logo";

type Step = "phone" | "otp" | "profile" | "done";
type AuthMode = "signin" | "newuser";

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [step, setStep] = useState<Step>("phone");
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isNewUser, setIsNewUser] = useState(true);

  // Clear errors when changing steps or mode
  useEffect(() => {
    setError(null);
  }, [step, mode]);

  const fullPhone = `${countryCode}${phone}`;

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: fullPhone }),
      });
      const json = await r.json();
      if (!r.ok) {
        setError(json.error ?? "Failed to send OTP. Please check the format.");
        return;
      }
      if (json.devOtp) setDevOtp(json.devOtp);
      setStep("otp");
    } catch {
      setError("A network error occurred. Please try again.");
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
        body: JSON.stringify({ phone: fullPhone, otp }),
      });
      const json = await r.json();
      if (!r.ok) {
        setError(json.error ?? "Verification failed. Please check the code.");
        return;
      }

      setIsNewUser(json.isNew);

      if (json.isNew === false) {
        // Existing user â€” log them in directly
        setStep("done");
        setTimeout(() => {
          router.push("/dashboard");
          router.refresh();
        }, 1500);
      } else {
        // New user â€” need profile setup
        if (mode === "signin") {
          // They tried to sign in but aren't registered yet
          setError("No account found with this number. Please switch to 'New User' to create an account.");
          setStep("phone");
        } else {
          // New user -> Auto-signup with empty profile so they can explore immediately
          try {
            const signupRes = await fetch("/api/auth/signup", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                phone: fullPhone,
                otpToken: json.otpToken,
                fullName: "",
                dateOfBirth: "",
                consents: [],
              }),
            });
            const signupJson = await signupRes.json();
            if (!signupRes.ok) {
              setError(signupJson.error ?? "Auto-signup failed. Please try again.");
              return;
            }
            setIsNewUser(true);
            setStep("done");
            setTimeout(() => {
              router.push("/dashboard");
              router.refresh();
            }, 1500);
          } catch {
            setError("A network error occurred during account creation.");
          }
        }
      }
    } catch {
      setError("A network error occurred. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // Progress steps
  const stepsList = [
    { label: "Phone", active: step === "phone" || step === "otp" || step === "done" },
    { label: "OTP", active: step === "otp" || step === "done" },
  ];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-brand-50 via-white to-gray-50 px-4 py-12 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 sm:px-6 lg:px-8">
      {/* Back to Home Link */}
      <div className="absolute top-6 left-6">
        <Link 
          href="/"
          className="flex items-center gap-1.5 text-sm font-medium text-gray-500 transition hover:text-brand-600 dark:text-gray-400 dark:hover:text-brand-400"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Home
        </Link>
      </div>

      <div className="w-full max-w-md space-y-8">
        <div className="flex flex-col items-center text-center">
          <Logo size={48} />
          <h2 className="mt-6 text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            {step === "phone" && (mode === "signin" ? "Welcome back" : "Create your account")}
            {step === "otp" && "Verify your phone"}
            {step === "done" && (isNewUser ? "Account created!" : "Welcome back!")}
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            {step === "phone" && (mode === "signin"
              ? "Enter your registered phone number to sign in."
              : "Enter your phone number to get started.")}
            {step === "otp" && `We sent a one-time code to ${fullPhone}`}
            {step === "done" && "Preparing your customized dashboard..."}
          </p>
        </div>

        {/* Sign In / New User Tab Toggle */}
        {step === "phone" && (
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-800/60">
            <button
              type="button"
              onClick={() => { setMode("signin"); setError(null); }}
              className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 ${
                mode === "signin"
                  ? "bg-white text-brand-700 shadow-md dark:bg-gray-900 dark:text-brand-400"
                  : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                </svg>
                Sign In
              </span>
            </button>
            <button
              type="button"
              onClick={() => { setMode("newuser"); setError(null); }}
              className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 ${
                mode === "newuser"
                  ? "bg-white text-brand-700 shadow-md dark:bg-gray-900 dark:text-brand-400"
                  : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                </svg>
                New User
              </span>
            </button>
          </div>
        )}

        {/* Progress Steps */}
        {step !== "done" && (
          <div className="flex items-center justify-center px-2">
            {stepsList.map((s, idx) => (
              <div key={idx} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all ${
                    s.active 
                      ? "bg-brand-600 text-white shadow-md shadow-brand-500/25 ring-4 ring-brand-100 dark:ring-brand-950" 
                      : "bg-gray-200 text-gray-400 dark:bg-gray-800 dark:text-gray-600"
                  }`}>
                    {idx + 1}
                  </div>
                  <span className={`mt-1 text-[10px] font-medium ${s.active ? "text-brand-600 dark:text-brand-400" : "text-gray-400 dark:text-gray-600"}`}>
                    {s.label}
                  </span>
                </div>
                {idx < stepsList.length - 1 && (
                  <div className={`h-0.5 w-12 sm:w-16 mx-3 -mt-4 transition-all ${
                    stepsList[idx + 1].active ? "bg-brand-600" : "bg-gray-200 dark:bg-gray-800"
                  }`} />
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 bg-white/80 px-8 py-10 shadow-xl border border-gray-100 backdrop-blur-md rounded-2xl dark:bg-gray-900/80 dark:border-gray-800/80">
          {error && (
            <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/30 dark:bg-red-950/20 dark:text-red-400" role="alert">
              <svg className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>{error}</div>
            </div>
          )}

          {step === "phone" && (
            <form onSubmit={handleRequestOtp} className="space-y-6">
              <div>
                <label htmlFor="phone" className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
                  Phone Number
                </label>
                <div className="mt-1 flex rounded-md shadow-sm">
                  <div className="relative flex items-center">
                    <select
                      id="countryCode"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="h-full rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 py-2.5 pl-3 pr-8 text-sm text-gray-500 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400"
                    >
                      <option value="+91">ðŸ‡®ðŸ‡³ +91</option>
                      <option value="+1">ðŸ‡ºðŸ‡¸ +1</option>
                      <option value="+44">ðŸ‡¬ðŸ‡§ +44</option>
                      <option value="+61">ðŸ‡¦ðŸ‡º +61</option>
                      <option value="+65">ðŸ‡¸ðŸ‡¬ +65</option>
                      <option value="+971">ðŸ‡¦ðŸ‡ª +971</option>
                      <option value="+49">ðŸ‡©ðŸ‡ª +49</option>
                      <option value="+33">ðŸ‡«ðŸ‡· +33</option>
                      <option value="+81">ðŸ‡¯ðŸ‡µ +81</option>
                      <option value="+82">ðŸ‡°ðŸ‡· +82</option>
                      <option value="+86">ðŸ‡¨ðŸ‡³ +86</option>
                      <option value="+60">ðŸ‡²ðŸ‡¾ +60</option>
                      <option value="+64">ðŸ‡³ðŸ‡¿ +64</option>
                      <option value="+41">ðŸ‡¨ðŸ‡­ +41</option>
                      <option value="+46">ðŸ‡¸ðŸ‡ª +46</option>
                    </select>
                  </div>
                  <input
                    id="phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                    className="block w-full rounded-r-lg border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || !phone}
                className="w-full inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-500/20 transition hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Sending OTP...
                  </>
                ) : (
                  mode === "signin" ? "Send OTP to Sign In" : "Send OTP to Create Account"
                )}
              </button>
            </form>
          )}

          {step === "otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-6">
              {devOtp && (
                <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 text-center dark:border-brand-900/30 dark:bg-brand-950/20">
                  <div className="text-3xl font-bold tracking-widest text-brand-800 dark:text-brand-400">{devOtp}</div>
                </div>
              )}

              <div>
                <label htmlFor="otp" className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
                  One-Time Code
                </label>
                <div className="mt-1 relative rounded-md shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 dark:text-gray-500">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    required
                    minLength={4}
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    className="block w-full pl-10 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                    placeholder="Enter code"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || otp.length < 4}
                className="w-full inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-500/20 transition hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Verifying...
                  </>
                ) : (
                  "Verify OTP"
                )}
              </button>

              <button
                type="button"
                onClick={() => setStep("phone")}
                className="w-full text-xs font-semibold text-gray-500 transition hover:text-gray-700 dark:hover:text-gray-300 underline"
              >
                Use a different number
              </button>
            </form>
          )}



          {step === "done" && (
            <div className="flex flex-col items-center justify-center text-center py-6 space-y-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-50 text-green-600 dark:bg-green-950/30 dark:text-green-400">
                <svg className="h-10 w-10 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                {isNewUser ? "Account created!" : "Welcome back!"}
              </h3>
              <p className="text-sm text-gray-550 dark:text-gray-400">
                {isNewUser
                  ? "Welcome to Borderless Opportunities. Redirecting to your dashboard..."
                  : "Successfully signed in. Redirecting to your dashboard..."}
              </p>
              <Link
                href="/dashboard"
                className="mt-6 inline-flex items-center justify-center rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-500/20 hover:bg-brand-700 transition"
              >
                Go to Dashboard
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
