/**
 * /opportunities/[id] — public detail page.
 *
 * Server component that loads the opportunity row and renders the full
 * details. The "Save" and "Apply now" actions are handled by the
 * client component <OpportunityActions />, which calls the API.
 */
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getOpportunityById,
  OpportunityStoreError,
} from "@/lib/opportunity-store";
import OpportunityActions from "./opportunity-actions";

export const dynamic = "force-dynamic";

export default async function OpportunityDetailPage({
  params,
}: {
  params: { id: string };
}) {
  let opp;
  try {
    opp = await getOpportunityById(params.id);
  } catch (err) {
    if (err instanceof OpportunityStoreError) {
      return <p className="text-sm text-red-700">{err.message}</p>;
    }
    throw err;
  }
  if (!opp) notFound();

  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <span className="rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700 dark:bg-brand-950 dark:text-brand-200">
            {opp.type}
          </span>
          <span>
            {opp.host_organization}
            {opp.city ? `, ${opp.city}` : ""} ({opp.country})
          </span>
          {opp.deadline && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              Deadline {opp.deadline.slice(0, 10)}
            </span>
          )}
        </div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">{opp.title}</h1>
        {opp.program && (
          <p className="text-sm text-gray-600 dark:text-gray-300">Program: {opp.program}</p>
        )}
      </header>

      <OpportunityActions
        opportunityId={opp.id}
        applicationUrl={opp.application_url}
        status={opp.status}
      />

      <section className="card space-y-2">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">About</h2>
        <p className="whitespace-pre-line text-sm text-gray-700 dark:text-gray-200">
          {opp.description}
        </p>
      </section>

      {opp.eligibility && (
        <section className="card space-y-2">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Eligibility</h2>
          <p className="whitespace-pre-line text-sm text-gray-700 dark:text-gray-200">
            {opp.eligibility}
          </p>
        </section>
      )}

      {opp.language_requirements && (
        <section className="card space-y-2">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            Language requirements
          </h2>
          <p className="text-sm text-gray-700 dark:text-gray-200">
            {opp.language_requirements}
          </p>
        </section>
      )}

      {(opp.tuition_or_cost_inr != null || opp.currency_native || opp.cost_native != null) && (
        <section className="card space-y-2">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Cost</h2>
          {opp.tuition_or_cost_inr != null && (
            <p className="text-sm text-gray-700 dark:text-gray-200">
              Approx. ₹{formatInr(opp.tuition_or_cost_inr)} INR
              {opp.currency_native && opp.currency_native !== "INR" && opp.cost_native != null
                ? ` (${formatCost(opp.cost_native, opp.currency_native)} in host currency)`
                : ""}
            </p>
          )}
        </section>
      )}

      {opp.tags && opp.tags.length > 0 && (
        <section className="card space-y-2">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Tags</h2>
          <p className="flex flex-wrap gap-1 text-xs text-gray-500">
            {opp.tags.map((t) => (
              <span
                key={t}
                className="rounded-full bg-gray-100 px-2 py-0.5 dark:bg-gray-800"
              >
                {t}
              </span>
            ))}
          </p>
        </section>
      )}

      <p className="text-xs text-gray-500">
        <Link href="/opportunities" className="underline">
          Back to opportunities
        </Link>
      </p>
    </article>
  );
}

function formatInr(n: number): string {
  if (n >= 1e7) return `${(n / 1e7).toFixed(1)} Cr`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(1)} L`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} k`;
  return n.toFixed(0);
}

function formatCost(n: number, currency: string): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M ${currency}`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k ${currency}`;
  return `${n.toFixed(0)} ${currency}`;
}
