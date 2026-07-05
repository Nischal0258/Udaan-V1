import Link from "next/link";

/**
 * 404 page. Rendered when no route matches. Uses the app shell, so the
 * user retains the brand navigation.
 */
export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">404</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 dark:text-white">
        Page not found
      </h1>
      <p className="mt-4 text-base text-gray-600 dark:text-gray-300">
        The page you are looking for does not exist or has been moved. Try one of these
        instead.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className="btn-primary">
          Back to home
        </Link>
        <Link href="/opportunities" className="btn-secondary">
          Browse opportunities
        </Link>
      </div>
    </section>
  );
}
