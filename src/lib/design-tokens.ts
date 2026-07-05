/**
 * Design tokens for Borderless Opportunities.
 *
 * The full token system is documented in docs/DESIGN-TOKENS.md. This module
 * exposes the same values as TypeScript constants so components and tests
 * can reference them without a magic-number audit.
 *
 * Categories:
 *   - Brand colour palette (1-950 scale)
 *   - Semantic colour tokens (background, foreground, muted, border, accent)
 *   - Spacing scale
 *   - Typography scale
 *   - Radii
 *   - Shadow scale
 *   - Breakpoints
 */
export const BRAND = {
  50: "#f0f7ff",
  100: "#e0effe",
  200: "#bae0fd",
  300: "#7cc8fb",
  400: "#36adf6",
  500: "#0c93e7",
  600: "#0074c5",
  700: "#015da0",
  800: "#064f83",
  900: "#0b426c",
  950: "#072a49",
} as const;

export const SEMANTIC_LIGHT = {
  background: "#ffffff",
  foreground: "#0b1220",
  muted: "#f5f7fa",
  mutedForeground: "#4b5563",
  border: "#e5e7eb",
  accent: BRAND[600],
  accentForeground: "#ffffff",
  danger: "#b42318",
  success: "#027a48",
  warning: "#b54708",
} as const;

export const SEMANTIC_DARK = {
  background: "#0b1220",
  foreground: "#e5e7eb",
  muted: "#111827",
  mutedForeground: "#9ca3af",
  border: "#1f2937",
  accent: BRAND[400],
  accentForeground: "#0b1220",
  danger: "#f97066",
  success: "#6ce9a6",
  warning: "#fdb022",
} as const;

export const SPACING = {
  xs: "0.25rem",
  sm: "0.5rem",
  md: "1rem",
  lg: "1.5rem",
  xl: "2rem",
  "2xl": "3rem",
  "3xl": "4rem",
  "4xl": "6rem",
} as const;

export const TYPOGRAPHY = {
  display: ["text-5xl", "font-bold", "tracking-tight"],
  h1: ["text-4xl", "font-bold", "tracking-tight"],
  h2: ["text-3xl", "font-semibold", "tracking-tight"],
  h3: ["text-2xl", "font-semibold"],
  h4: ["text-xl", "font-semibold"],
  body: ["text-base"],
  bodyLg: ["text-lg"],
  small: ["text-sm"],
  xs: ["text-xs"],
} as const;

export const RADII = {
  sm: "0.25rem",
  md: "0.5rem",
  lg: "0.75rem",
  xl: "1rem",
  "2xl": "1.5rem",
  full: "9999px",
} as const;

export const SHADOWS = {
  sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
  md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.05)",
  lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.05)",
  xl: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.05)",
} as const;

export const BREAKPOINTS = {
  sm: "640px",
  md: "768px",
  lg: "1024px",
  xl: "1280px",
  "2xl": "1536px",
} as const;

/**
 * The minimum viewport widths we explicitly test for responsive layouts
 * (per the V1 checklist). Components that need to behave differently at
 * mobile / tablet / desktop should key off these.
 */
export const RESPONSIVE_TARGETS = {
  mobile: 360,
  tablet: 768,
  laptop: 1024,
  desktop: 1440,
} as const;
