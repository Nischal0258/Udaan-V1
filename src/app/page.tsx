import Link from "next/link";

/**
 * Landing page. Hero (value prop + primary CTA), three feature cards,
 * "How it works" steps, and a final CTA. All copy is in English.
 */
export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="text-center">
            <span className="inline-block rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 dark:border-brand-800 dark:bg-brand-950 dark:text-brand-200">
              AI-mentored discovery for Indian students
            </span>
            <h1 className="mt-6 text-balance text-5xl font-bold tracking-tight text-gray-900 sm:text-6xl dark:text-white">
              Find your next opportunity{" "}
              <span className="text-brand-600 dark:text-brand-400">abroad</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-gray-600 sm:text-xl dark:text-gray-300">
              Study, work, scholarship, and professional programs across the US, UK, EU, and
              beyond. Verified documents via Digilocker, personalized matching, and an AI
              mentor that actually knows the deadlines.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <Link href="/signup" className="btn-primary">
                Create your free account
              </Link>
              <Link href="/opportunities" className="btn-secondary">
                Browse opportunities
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-gray-200 bg-gray-50 py-16 dark:border-gray-800 dark:bg-gray-900">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
            What you get
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-gray-600 dark:text-gray-300">
            Everything you need to discover, evaluate, and apply to international
            opportunities, designed for the Indian context.
          </p>
          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-3">
            <Feature
              title="AI mentor"
              body="Ask questions in plain English. Get grounded answers with citations back to the original program pages."
            />
            <Feature
              title="Digilocker verified"
              body="Link your Aadhaar, PAN, and academic documents with one-tap consent. We never see your full ID numbers."
            />
            <Feature
              title="Indian by default"
              body="Budgets in LPA, deadlines in IST, DPDPA-aware consent flows. Foreign without forgetting where you start."
            />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
            How it works
          </h2>
          <ol className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-3">
            <Step n={1} title="Sign up" body="Phone OTP. No password. Two minutes." />
            <Step
              n={2}
              title="Tell us about you"
              body="Academics, target countries, budget. The more you share, the better the matches."
            />
            <Step
              n={3}
              title="Apply with confidence"
              body="Save opportunities, track deadlines, and let your AI mentor draft application materials."
            />
          </ol>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-gray-200 bg-brand-50 py-16 dark:border-gray-800 dark:bg-brand-950">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-brand-900 dark:text-brand-100">
            Ready to look beyond?
          </h2>
          <p className="mt-3 text-lg text-brand-800 dark:text-brand-200">
            Sign up to get a personalized shortlist of opportunities matched to your
            academics, target countries, and budget.
          </p>
          <div className="mt-8">
            <Link href="/signup" className="btn-primary">
              Create your free account
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function Feature({ title, body }: { title: string; body: string }) {
  return (
    <div className="card">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white">{title}</h3>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{body}</p>
    </div>
  );
}

function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <li className="card">
      <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
        {n}
      </div>
      <h3 className="mt-3 text-base font-semibold text-gray-900 dark:text-white">{title}</h3>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{body}</p>
    </li>
  );
}
