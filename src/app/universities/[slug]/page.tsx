/**
 * /universities/[slug] — public detail page.
 *
 * Shows the university profile + all active partnerships, plus a CTA
 * to "Browse opportunities" from this university. In WP-8, the
 * opportunity list will be filtered by `university_id`.
 */
import Link from "next/link";
import { notFound } from "next/navigation";
import { getUniversityBySlug, listPartnershipsForUniversity, UniversityStoreError } from "@/lib/university-store";

export const dynamic = "force-dynamic";

export default async function UniversityDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  let uni;
  try {
    uni = await getUniversityBySlug(params.slug);
  } catch (err) {
    return (
      <p className="text-sm text-red-700">
        {err instanceof UniversityStoreError ? err.message : "Failed to load university"}
      </p>
    );
  }
  if (!uni) notFound();

  const partnerships = await listPartnershipsForUniversity(uni.id);
  const active = partnerships.filter((p) => p.status === "active");

  return (
    <article>
      <header className="flex flex-wrap items-center gap-4">
        {uni.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={uni.logo_url}
            alt=""
            width={64}
            height={64}
            className="h-16 w-16 rounded object-contain"
          />
        ) : (
          <div className="h-16 w-16 rounded bg-gray-100 dark:bg-gray-800" aria-hidden="true" />
        )}
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{uni.name}</h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {[uni.city, uni.country].filter(Boolean).join(", ")}
            {uni.founded_year ? ` · Founded ${uni.founded_year}` : ""}
            {uni.ranking_global ? ` · Global rank #${uni.ranking_global}` : ""}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link href={`/opportunities?university=${uni.slug}`} className="btn-primary">
            Browse opportunities
          </Link>
          {uni.website ? (
            <a
              href={uni.website}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
            >
              Visit website
            </a>
          ) : null}
        </div>
      </header>

      <section className="mt-8 card">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">About</h2>
        <p className="mt-2 text-sm text-gray-700 dark:text-gray-200">
          {uni.description ?? "No description yet."}
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">
          Active partnerships ({active.length})
        </h2>
        {active.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">No active partnerships recorded.</p>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {active.map((p) => (
              <li key={p.id} className="rounded-md border border-gray-200 p-4 text-sm dark:border-gray-800">
                <p className="font-medium text-gray-900 dark:text-white">
                  {p.partnership_type}
                </p>
                <p className="text-xs text-gray-500">
                  Since {p.partnership_since}
                  {p.partnership_until ? ` until ${p.partnership_until}` : " (open-ended)"}
                </p>
                {p.notes && <p className="mt-2 text-sm text-gray-700 dark:text-gray-200">{p.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
