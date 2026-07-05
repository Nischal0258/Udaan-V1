"use client";
/**
 * Left sidebar for authed pages. Client component so it can use
 * `usePathname` for active-link highlighting.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Sidebar() {
  const pathname = usePathname();
  const items = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/onboarding", label: "Profile" },
    { href: "/me", label: "Edit profile" },
    { href: "/my-applications", label: "My applications" },
    { href: "/tax-ids", label: "Tax IDs" },
    { href: "/documents", label: "Documents" },
    { href: "/opportunities", label: "Opportunities" },
    { href: "/mentor", label: "AI Mentor" },
  ];
  return (
    <nav
      aria-label="Account sections"
      className="hidden w-56 shrink-0 border-r border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950 md:block"
    >
      <ul className="space-y-1 text-sm">
        {items.map((it) => {
          const active = pathname === it.href || pathname.startsWith(it.href + "/");
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={
                  "block rounded-md px-3 py-2 font-medium transition " +
                  (active
                    ? "bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-200"
                    : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800")
                }
              >
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
