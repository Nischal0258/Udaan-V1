import Link from "next/link";

/**
 * Landing page. Hero (value prop + primary CTA), three feature cards,
 * "How it works" steps, and a final CTA. All copy is in English.
 */
export default function HomePage() {
  return (
    <div className="relative isolate overflow-hidden bg-white dark:bg-gray-950">
      {/* Background decoration */}
      <div
        className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80"
        aria-hidden="true"
      >
        <div
          className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-brand-400 to-indigo-600 opacity-20 dark:from-brand-600 dark:to-indigo-950 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"
          style={{
            clipPath:
              "polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)",
          }}
        />
      </div>

      {/* Hero */}
      <section className="relative overflow-hidden py-24 sm:py-32">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50/50 px-3.5 py-1 text-xs font-semibold text-brand-700 backdrop-blur-md dark:border-brand-900/30 dark:bg-brand-950/20 dark:text-brand-300">
              <span className="flex h-1.5 w-1.5 rounded-full bg-brand-600 dark:bg-brand-400 animate-pulse" />
              AI-mentored discovery for Indian students
            </span>
            <h1 className="mt-8 text-balance text-4xl font-extrabold tracking-tight text-gray-900 sm:text-6xl dark:text-white">
              Find your next opportunity{" "}
              <span className="bg-gradient-to-r from-brand-600 to-indigo-600 bg-clip-text text-transparent dark:from-brand-400 dark:to-indigo-400">
                abroad
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-balance text-base leading-relaxed text-gray-650 dark:text-gray-305 sm:text-lg">
              Study, work, scholarship, and professional programs across the US, UK, EU, and
              beyond. Verified documents via Digilocker, personalized matching, and an AI
              mentor that actually knows the deadlines.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <Link 
                href="/login" 
                className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-500/20 transition hover:bg-brand-700 hover:shadow-xl hover:shadow-brand-500/30 hover:scale-[1.01] duration-200 focus:outline-none"
              >
                Create your free account
              </Link>
              <Link 
                href="/opportunities" 
                className="rounded-lg border border-gray-300 bg-white/85 px-5 py-2.5 text-sm font-bold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900 dark:border-gray-800 dark:bg-gray-900/80 dark:text-gray-350 dark:hover:bg-gray-800 dark:hover:text-white focus:outline-none"
              >
                Browse opportunities
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-y border-gray-200 bg-gray-50/50 py-20 dark:border-gray-800/80 dark:bg-gray-900/20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              What you get
            </h2>
            <p className="mt-4 text-sm text-gray-600 dark:text-gray-400">
              Everything you need to discover, evaluate, and apply to international
              opportunities, designed for the Indian context.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <Feature
              icon={
                <svg className="h-6 w-6 text-brand-600 dark:text-brand-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              }
              title="AI mentor"
              body="Ask questions in plain English. Get grounded answers with citations back to the original program pages."
            />
            <Feature
              icon={
                <svg className="h-6 w-6 text-brand-600 dark:text-brand-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              }
              title="Digilocker verified"
              body="Link your Aadhaar, PAN, and academic documents with one-tap consent. We never see your full ID numbers."
            />
            <Feature
              icon={
                <svg className="h-6 w-6 text-brand-600 dark:text-brand-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                </svg>
              }
              title="Indian by default"
              body="Budgets in LPA, deadlines in IST, DPDPA-aware consent flows. Foreign without forgetting where you start."
            />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 bg-white dark:bg-gray-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              How it works
            </h2>
            <p className="mt-4 text-sm text-gray-650 dark:text-gray-400">
              Get matched and prepare your applications in three simple steps.
            </p>
          </div>
          <ol className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <Step n={1} title="Sign up" body="Phone OTP verification. No password needed. Quick and secure sign-up in under 2 minutes." />
            <Step
              n={2}
              title="Tell us about you"
              body="Add your academic background, target destinations, and budget. Accurate profiles yield highly tailored opportunity suggestions."
            />
            <Step
              n={3}
              title="Apply with confidence"
              body="Save opportunities, track key application deadlines, and consult your AI mentor to draft and polish application materials."
            />
          </ol>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative overflow-hidden bg-brand-600 py-16 dark:bg-brand-950 border-t border-brand-500/30">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight text-white">
            Ready to look beyond?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-brand-100 dark:text-brand-200">
            Sign up to get a personalized shortlist of opportunities matched to your
            academics, target countries, and budget.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link 
              href="/login" 
              className="rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-brand-700 shadow-md transition hover:bg-brand-50 hover:scale-[1.01] duration-150 focus:outline-none"
            >
              Get started now
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function Feature({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="group rounded-2xl border border-gray-200/60 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-md hover:shadow-brand-500/5 dark:border-gray-800/80 dark:bg-gray-900/60 dark:hover:border-brand-900/50 dark:hover:shadow-brand-950/20">
      <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 transition-colors group-hover:bg-brand-100 dark:bg-brand-950/50 dark:group-hover:bg-brand-900/30">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-bold text-gray-900 dark:text-white">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-405">{body}</p>
    </div>
  );
}

function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <li className="relative group rounded-2xl border border-gray-150 bg-white p-6 shadow-sm transition-all duration-300 hover:border-gray-250 dark:border-gray-850 dark:bg-gray-900/30 dark:hover:border-gray-750">
      <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white shadow-sm shadow-brand-500/10">
        {n}
      </div>
      <h3 className="mt-4 text-lg font-bold text-gray-900 dark:text-white">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-410">{body}</p>
    </li>
  );
}

