/**
 * /opportunities — public list of opportunities.
 *
 * Server component. Reads `?type=`, `?country=`, `?q=`, `?deadlineBefore=`
 * and forwards to the store. Renders a responsive grid with the type
 * pill, host, country, deadline countdown, and a short summary.
 */
import Link from "next/link";
import { listOpportunities, OpportunityStoreError } from "@/lib/opportunity-store";
import { listOpportunitiesQuerySchema, OPPORTUNITY_TYPES } from "@/lib/schemas/opportunity";

export const dynamic = "force-dynamic";

export default async function OpportunitiesListPage({
  searchParams,
}: {
  searchParams: {
    type?: string;
    country?: string;
    q?: string;
    deadlineBefore?: string;
    page?: string;
    sort?: string;
  };
}) {
  const parsed = listOpportunitiesQuerySchema.safeParse({
    type: searchParams.type,
    country: searchParams.country,
    q: searchParams.q,
    deadlineBefore: searchParams.deadlineBefore,
    page: searchParams.page,
    sort: searchParams.sort,
  });
  if (!parsed.success) {
    return <p className="text-sm text-red-700">Invalid query.</p>;
  }
  let result;
  try {
    result = await listOpportunities(parsed.data);
  } catch (err) {
    return (
      <p className="text-sm text-red-700">
        {err instanceof OpportunityStoreError ? err.message : "Failed to load opportunities"}
      </p>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
        Opportunities abroad
      </h1>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
        Browse {result.total} program{result.total === 1 ? "" : "s"} across study, work,
        professional, and scholarship tracks.
      </p>

      <form
        className="mt-6 flex flex-wrap items-end gap-3"
        action="/opportunities"
        method="get"
      >
        <div>
          <label className="label" htmlFor="q">
            Search title
          </label>
          <input id="q" name="q" defaultValue={parsed.data.q ?? ""} className="input mt-1" />
        </div>
        <div>
          <label className="label" htmlFor="type">
            Type
          </label>
          <select
            id="type"
            name="type"
            defaultValue={parsed.data.type ?? ""}
            className="input mt-1"
          >
            <option value="">All</option>
            {OPPORTUNITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="country">
            Country
          </label>
          <input
            id="country"
            name="country"
            defaultValue={parsed.data.country ?? ""}
            className="input mt-1 uppercase"
            maxLength={2}
          />
        </div>
        <div>
          <label className="label" htmlFor="deadlineBefore">
            Deadline before
          </label>
          <input
            id="deadlineBefore"
            name="deadlineBefore"
            type="date"
            defaultValue={parsed.data.deadlineBefore ?? ""}
            className="input mt-1"
          />
        </div>
        <div>
          <label className="label" htmlFor="sort">
            Sort
          </label>
          <select
            id="sort"
            name="sort"
            defaultValue={parsed.data.sort}
            className="input mt-1"
          >
            <option value="created_desc">Newest first</option>
            <option value="deadline_asc">Deadline (soonest)</option>
            <option value="deadline_desc">Deadline (latest)</option>
            <option value="title_asc">Title (A-Z)</option>
          </select>
        </div>
        <button type="submit" className="btn-primary">
          Filter
        </button>
      </form>

      {result.data.length === 0 ? (
        <p className="mt-8 text-sm text-gray-500">
          No opportunities match these filters. Try widening the country or deadline.
        </p>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.data.map((o) => (
            <li key={o.id} className="card flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-950 dark:text-brand-200">
                  {o.type}
                </span>
                <span className="text-xs text-gray-500">
                  {o.deadline ? deadlineLabel(o.deadline) : "Rolling"}
                </span>
              </div>
              <Link
                href={`/opportunities/${o.id}`}
                className="text-sm font-semibold text-gray-900 hover:underline dark:text-white"
              >
                {o.title}
              </Link>
              <p className="text-xs text-gray-500">
                {o.host_organization}
                {o.city ? `, ${o.city}` : ""} ({o.country})
              </p>
              {o.short_summary ? (
                <p className="line-clamp-3 text-sm text-gray-700 dark:text-gray-300">
                  {o.short_summary}
                </p>
              ) : o.description ? (
                <p className="line-clamp-3 text-sm text-gray-700 dark:text-gray-300">
                  {o.description}
                </p>
              ) : null}
              {o.tuition_or_cost_inr != null && (
                <p className="mt-auto text-xs text-gray-500">
                  Approx. ₹{formatInr(o.tuition_or_cost_inr)}
                </p>
              )}
              {o.tags && o.tags.length > 0 && (
                <p className="flex flex-wrap gap-1 text-xs text-gray-500">
                  {o.tags.slice(0, 4).map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-gray-100 px-2 py-0.5 dark:bg-gray-800"
                    >
                      {t}
                    </span>
                  ))}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {result.total > result.pageSize && (
        <nav className="mt-8 flex items-center gap-2 text-sm" aria-label="Pagination">
          {parsed.data.page > 1 && (
            <Link
              href={{ query: { ...searchParams, page: String(parsed.data.page - 1) } }}
              className="btn-secondary"
            >
              Previous
            </Link>
          )}
          <span className="text-gray-500">
            Page {parsed.data.page} of {Math.ceil(result.total / result.pageSize)}
          </span>
          {parsed.data.page * result.pageSize < result.total && (
            <Link
              href={{ query: { ...searchParams, page: String(parsed.data.page + 1) } }}
              className="btn-secondary"
            >
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}

function deadlineLabel(deadline: string): string {
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return "Deadline TBD";
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  const days = Math.max(0, Math.round(diffMs / (24 * 60 * 60 * 1000)));
  if (days === 0) return "Closes today";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} left`;
  const months = Math.round(days / 30);
  return `${months} month${months === 1 ? "" : "s"} left`;
}

function formatInr(n: number): string {
  if (n >= 1e7) return `${(n / 1e7).toFixed(1)} Cr`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(1)} L`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} k`;
  return n.toFixed(0);
}
