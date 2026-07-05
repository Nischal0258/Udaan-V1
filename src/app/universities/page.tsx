/**
 * /universities — public list of partner universities.
 *
 * Server component. Reads `?country=`, `?status=`, `?q=` and forwards to
 * the API. Renders a simple, accessible, responsive list.
 */
import Link from "next/link";
import { listUniversities, UniversityStoreError } from "@/lib/university-store";
import { listUniversitiesQuerySchema } from "@/lib/schemas/university";

export const dynamic = "force-dynamic";

export default async function UniversitiesListPage({
  searchParams,
}: {
  searchParams: { country?: string; status?: string; q?: string; page?: string };
}) {
  const parsed = listUniversitiesQuerySchema.safeParse({
    country: searchParams.country,
    status: searchParams.status,
    q: searchParams.q,
    page: searchParams.page,
  });
  if (!parsed.success) {
    return <p className="text-sm text-red-700">Invalid query.</p>;
  }
  let result;
  try {
    result = await listUniversities(parsed.data);
  } catch (err) {
    return (
      <p className="text-sm text-red-700">
        {err instanceof UniversityStoreError ? err.message : "Failed to load universities"}
      </p>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Partner universities</h1>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
        Browse {result.total} institution{result.total === 1 ? "" : "s"} the platform works with.
      </p>

      <form className="mt-6 flex flex-wrap items-end gap-3" action="/universities" method="get">
        <div>
          <label className="label" htmlFor="q">
            Name search
          </label>
          <input id="q" name="q" defaultValue={parsed.data.q ?? ""} className="input mt-1" />
        </div>
        <div>
          <label className="label" htmlFor="country">
            Country
          </label>
          <input id="country" name="country" defaultValue={parsed.data.country ?? ""} className="input mt-1 uppercase" maxLength={2} />
        </div>
        <div>
          <label className="label" htmlFor="status">
            Status
          </label>
          <select id="status" name="status" defaultValue={parsed.data.status ?? ""} className="input mt-1">
            <option value="">All</option>
            <option value="prospect">Prospect</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="terminated">Terminated</option>
          </select>
        </div>
        <button type="submit" className="btn-primary">Filter</button>
      </form>

      {result.data.length === 0 ? (
        <p className="mt-8 text-sm text-gray-500">No universities match these filters.</p>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.data.map((u) => (
            <li key={u.id} className="card flex flex-col gap-2">
              <div className="flex items-center gap-3">
                {u.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={u.logo_url} alt="" width={40} height={40} className="h-10 w-10 rounded object-contain" />
                ) : (
                  <div className="h-10 w-10 rounded bg-gray-100 dark:bg-gray-800" aria-hidden="true" />
                )}
                <div>
                  <Link href={`/universities/${u.slug}`} className="text-sm font-semibold text-brand-700 hover:underline">
                    {u.name}
                  </Link>
                  <p className="text-xs text-gray-500">
                    {u.city ? `${u.city}, ` : ""}{u.country}
                  </p>
                </div>
              </div>
              <p className="line-clamp-3 text-sm text-gray-700 dark:text-gray-300">
                {u.description ?? "No description yet."}
              </p>
              <p className="mt-auto text-xs text-gray-500">
                <span className="rounded-full bg-gray-100 px-2 py-0.5 dark:bg-gray-800">
                  {u.status}
                </span>
                {u.ranking_global ? ` · Ranked #${u.ranking_global} globally` : ""}
              </p>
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
