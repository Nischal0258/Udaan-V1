/**
 * Root loading UI. Shown while a server component is suspending (e.g. a
 * data fetch in a server component). Keeps the header + footer mounted
 * and shows a skeleton in the main slot.
 */
export default function Loading() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-1/3 rounded bg-gray-200 dark:bg-gray-800" />
        <div className="h-4 w-2/3 rounded bg-gray-200 dark:bg-gray-800" />
        <div className="h-4 w-1/2 rounded bg-gray-200 dark:bg-gray-800" />
      </div>
    </section>
  );
}
