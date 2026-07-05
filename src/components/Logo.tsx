import Link from "next/link";

/**
 * Brand logo. Pure SVG so it scales cleanly at any size and renders
 * identically in light and dark themes via currentColor.
 *
 * Usage:
 *   <Logo />              -- default size (32px mark + wordmark)
 *   <Logo size={48} />    -- bigger
 *   <Logo hideWordmark /> -- just the mark (e.g. favicon use)
 */
export default function Logo({
  size = 32,
  hideWordmark = false,
}: {
  size?: number;
  hideWordmark?: boolean;
}) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 text-brand-700 dark:text-brand-300"
      aria-label="Borderless Opportunities home"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="2" />
        <path
          d="M2 16 H30 M16 2 V30 M6 6 L26 26 M26 6 L6 26"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.45"
        />
        <circle cx="16" cy="16" r="4" fill="currentColor" />
      </svg>
      {!hideWordmark && (
        <span className="text-base font-semibold tracking-tight">
          Borderless <span className="text-brand-500">Opportunities</span>
        </span>
      )}
    </Link>
  );
}
