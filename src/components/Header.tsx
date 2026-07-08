"use client";
/**
 * Top navigation header.
 *
 * Renders the brand logo, primary nav links, a theme toggle, and a
 * sign-in / dashboard CTA that reflects the current session.
 *
 * The "signed in" state is fetched from /api/auth/me on mount so the
 * header re-renders correctly after signup/login without a full refresh.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";

interface MeResponse {
  user?: { id: string; fullName: string | null; role: string } | null;
}

export default function Header() {
  const router = useRouter();
  const [user, setUser] = useState<MeResponse["user"] | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/auth/me");
        const json = (await r.json()) as MeResponse;
        setUser(json.user ?? null);
      } catch {
        setUser(null);
      } finally {
        setChecked(true);
      }
    })();
  }, [router]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/80 backdrop-blur dark:border-gray-800 dark:bg-gray-950/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-8">
          <Logo />
          <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
            <NavLink href="/opportunities">Opportunities</NavLink>
            <NavLink href="/universities">Universities</NavLink>
            {user && <NavLink href="/dashboard">Dashboard</NavLink>}
            {user && <NavLink href="/documents">Documents</NavLink>}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          {checked && user ? (
            <div className="flex items-center gap-4">
              <span className="hidden text-sm font-medium text-gray-700 dark:text-gray-300 sm:inline">
                {user.fullName ?? "You"}
              </span>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 hover:text-gray-900 dark:border-gray-750 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white focus:outline-none"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                href="/login"
                className="text-xs font-semibold text-gray-600 transition hover:text-brand-600 dark:text-gray-400 dark:hover:text-brand-400"
              >
                Sign in
              </Link>
              <Link
                href="/login"
                className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-md shadow-brand-500/10 transition hover:bg-brand-700 focus:outline-none"
              >
                Get started
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="text-sm font-medium text-gray-700 transition hover:text-brand-700 dark:text-gray-300 dark:hover:text-brand-300"
    >
      {children}
    </Link>
  );
}
