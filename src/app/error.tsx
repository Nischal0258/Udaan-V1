"use client";
/**
 * Root error boundary. Catches any uncaught error in a route segment and
 * surfaces a friendly retry UI. Logs the error to the console so
 * developers see it in their terminal (Sentry wire-up is WP-12).
 */
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error("[GlobalError]", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-white font-sans text-gray-900 antialiased dark:bg-gray-950 dark:text-gray-100">
        <section className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
          <p className="text-sm font-semibold text-red-600 dark:text-red-400">500</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 dark:text-white">
            Something went wrong
          </h1>
          <p className="mt-4 text-base text-gray-600 dark:text-gray-300">
            We hit an unexpected error. Your data is safe. Please try again, and if the
            problem persists contact support.
          </p>
          {error.digest && (
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-500">
              Reference: <code className="font-mono">{error.digest}</code>
            </p>
          )}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button onClick={reset} className="btn-primary">
              Try again
            </button>
            <a href="/" className="btn-secondary">
              Back to home
            </a>
          </div>
        </section>
      </body>
    </html>
  );
}
