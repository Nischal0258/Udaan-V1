"use client";
/**
 * Light/dark theme toggle.
 *
 * Behaviour:
 *   - On mount, reads the stored preference (localStorage key `bo-theme`).
 *     Falls back to the system preference (`prefers-color-scheme`).
 *   - On toggle, persists the explicit user choice and updates the
 *     `class="dark"` on the html element.
 *   - Renders three options: light, dark, system.
 *
 * The actual CSS variables and `dark` class are wired up in globals.css and
 * tailwind.config.ts. This component is the only place that touches
 * document.documentElement.classList.
 */
import { useEffect, useState } from "react";

type Theme = "light" | "dark" | "system";
const STORAGE_KEY = "bo-theme";

function getInitial(): Theme {
  if (typeof window === "undefined") return "system";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark" || stored === "system") return stored;
  return "system";
}

function applyTheme(t: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isDark =
    t === "dark" ||
    (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", isDark);
  // Reflect the resolved scheme to assistive tech + browser chrome.
  root.style.colorScheme = isDark ? "dark" : "light";
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const initial = getInitial();
    setTheme(initial);
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    applyTheme(theme);
    if (theme === "system") {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, theme);
    }
  }, [theme, mounted]);

  // React to system preference changes while the user has chosen "system".
  useEffect(() => {
    if (!mounted) return;
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme, mounted]);

  if (!mounted) {
    // Avoid hydration mismatch; the markup below is identical for any
    // theme so SSR and the first paint are visually stable.
    return (
      <div
        role="group"
        aria-label="Theme"
        className="inline-flex items-center rounded-md border border-gray-300 p-0.5 text-xs dark:border-gray-700"
      >
        <ThemeButton label="Light" value="light" active={false} onSelect={setTheme} />
        <ThemeButton label="Dark" value="dark" active={false} onSelect={setTheme} />
        <ThemeButton label="System" value="system" active={true} onSelect={setTheme} />
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme"
      className="inline-flex items-center rounded-md border border-gray-300 p-0.5 text-xs dark:border-gray-700"
    >
      <ThemeButton label="Light" value="light" active={theme === "light"} onSelect={setTheme} />
      <ThemeButton label="Dark" value="dark" active={theme === "dark"} onSelect={setTheme} />
      <ThemeButton
        label="System"
        value="system"
        active={theme === "system"}
        onSelect={setTheme}
      />
    </div>
  );
}

function ThemeButton({
  label,
  value,
  active,
  onSelect,
}: {
  label: string;
  value: Theme;
  active: boolean;
  onSelect: (t: Theme) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onSelect(value)}
      className={
        "rounded px-2 py-1 font-medium transition focus:outline-none focus:ring-2 focus:ring-brand-500 " +
        (active
          ? "bg-brand-600 text-white"
          : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800")
      }
    >
      {label}
    </button>
  );
}
