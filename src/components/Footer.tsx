import Link from "next/link";

/**
 * Site footer. Static (no state) so it can be a server component.
 *
 * Sections:
 *   - Product links
 *   - Legal links (privacy, terms)
 *   - Brand + small print
 *
 * The legal pages referenced here will be built in WP-12. Until then
 * the links render but the destinations are 404 (intentional, the 404
 * page itself is part of WP-5).
 */
export default function Footer() {
  return (
    <footer className="mt-16 border-t border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Product</h2>
            <ul className="mt-3 space-y-2 text-sm text-gray-600 dark:text-gray-400">
              <li>
                <Link href="/opportunities" className="hover:text-brand-700 dark:hover:text-brand-300">
                  Opportunities
                </Link>
              </li>
              <li>
                <Link href="/universities" className="hover:text-brand-700 dark:hover:text-brand-300">
                  Universities
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-brand-700 dark:hover:text-brand-300">
                  Dashboard
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Legal</h2>
            <ul className="mt-3 space-y-2 text-sm text-gray-600 dark:text-gray-400">
              <li>
                <Link href="/legal/privacy" className="hover:text-brand-700 dark:hover:text-brand-300">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/legal/terms" className="hover:text-brand-700 dark:hover:text-brand-300">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Borderless</h2>
            <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
              AI-mentored discovery of study, work, scholarship, and professional
              opportunities abroad for Indian students.
            </p>
          </div>
        </div>
        <p className="mt-12 text-xs text-gray-500 dark:text-gray-500">
          &copy; {new Date().getFullYear()} Borderless Opportunities. Built for portfolio
          and academic evaluation. Not affiliated with any government.
        </p>
      </div>
    </footer>
  );
}
