# Design Tokens

This document is the canonical reference for the design tokens used across
Borderless Opportunities. The values live in two places:

- `src/lib/design-tokens.ts` — TypeScript constants (used in code, imported by
  components and tests).
- `src/app/globals.css` + `tailwind.config.ts` — CSS variables and Tailwind
  utility classes (used by markup).

If you change a value, change it in **both** places. Tests in
`tests/unit/design-tokens.test.ts` assert that the two representations agree.

---

## Brand Palette

The brand colour is a calm, trustworthy blue. Used for primary actions, the
logo mark, and the AI mentor's "active" state.

| Token    | Hex       | Use                                       |
| -------- | --------- | ----------------------------------------- |
| `brand-50`  | `#f0f7ff` | Subtle background for callouts            |
| `brand-100` | `#e0effe` | Hover background for light buttons        |
| `brand-200` | `#bae0fd` | Border accents                            |
| `brand-300` | `#7cc8fb` | Disabled icon, focus ring at low contrast |
| `brand-400` | `#36adf6` | Decorative only                           |
| `brand-500` | `#0c93e7` | Active state on interactive elements     |
| `brand-600` | `#0074c5` | **Primary** — buttons, links, focus ring  |
| `brand-700` | `#015da0` | Primary hover                             |
| `brand-800` | `#064f83` | Primary active                            |
| `brand-900` | `#0b426c` | Heading text on light backgrounds         |
| `brand-950` | `#072a49` | Heading text on dark backgrounds          |

## Semantic Tokens

Semantic tokens resolve to a brand or neutral value depending on the active
theme. Components should reference the **semantic** name, not the brand name,
so they pick up the right shade in light and dark.

| Semantic token       | Light       | Dark        | Use                                  |
| -------------------- | ----------- | ----------- | ------------------------------------ |
| `background`         | `#ffffff`   | `#0b1220`   | Page background                      |
| `foreground`         | `#0b1220`   | `#e5e7eb`   | Body text                            |
| `muted`              | `#f5f7fa`   | `#111827`   | Card sub-sections, code blocks       |
| `muted-foreground`   | `#4b5563`   | `#9ca3af`   | Secondary text                       |
| `border`             | `#e5e7eb`   | `#1f2937`   | Hairline borders, input outlines     |
| `accent`             | `brand-600` | `brand-400` | CTAs, active nav                     |
| `danger`             | `#b42318`   | `#f97066`   | Destructive actions, errors          |
| `success`            | `#027a48`   | `#6ce9a6`   | Confirmations, success states        |
| `warning`            | `#b54708`   | `#fdb022`   | Soft warnings, in-progress           |

## Spacing

A linear scale based on `0.25rem` increments. Components should not
introduce ad-hoc values.

| Token | Value     |
| ----- | --------- |
| `xs`  | `0.25rem` |
| `sm`  | `0.5rem`  |
| `md`  | `1rem`    |
| `lg`  | `1.5rem`  |
| `xl`  | `2rem`    |
| `2xl` | `3rem`    |
| `3xl` | `4rem`    |
| `4xl` | `6rem`    |

## Typography

The type scale is defined in `TYPOGRAPHY` in `design-tokens.ts`. The default
font stack is:

```css
ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif
```

| Role     | Tailwind class                       |
| -------- | ------------------------------------ |
| Display  | `text-5xl font-bold tracking-tight`  |
| H1       | `text-4xl font-bold tracking-tight`  |
| H2       | `text-3xl font-semibold tracking-tight` |
| H3       | `text-2xl font-semibold`             |
| H4       | `text-xl font-semibold`              |
| Body     | `text-base`                          |
| Body Lg  | `text-lg`                            |
| Small    | `text-sm`                            |
| XS       | `text-xs`                            |

## Radii

| Token | Value     | Use                          |
| ----- | --------- | ---------------------------- |
| `sm`  | `0.25rem` | Tags, chips                  |
| `md`  | `0.5rem`  | Inputs, buttons              |
| `lg`  | `0.75rem` | Cards                        |
| `xl`  | `1rem`    | Featured cards, hero blocks  |
| `2xl` | `1.5rem`  | Modals                       |
| `full`| `9999px`  | Avatars, status dots         |

## Shadows

| Token | Use                          |
| ----- | ---------------------------- |
| `sm`  | Subtle elevation, hover      |
| `md`  | Default card                 |
| `lg`  | Dropdowns, popovers          |
| `xl`  | Modals, focused panels       |

## Responsive Breakpoints

Components must be tested at the following viewport widths. Anything narrower
than `360px` is out of scope (a small number of feature phones in India still
use this size).

| Name    | Min width | Notes                          |
| ------- | --------- | ------------------------------ |
| Mobile  | `360px`   | Required by V1 checklist       |
| Tablet  | `768px`   | Required by V1 checklist       |
| Laptop  | `1024px`  | Required by V1 checklist       |
| Desktop | `1440px`  | Required by V1 checklist       |

Tailwind's defaults are used: `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl`
1536. Our content is laid out to look correct at all four required widths
without horizontal scroll.

## Accessibility Targets

- **Colour contrast**: all text/background pairs must clear WCAG 2.1 AA
  (4.5:1 for body, 3:1 for large). Verified via Lighthouse in CI.
- **Focus**: every interactive element has a visible focus ring
  (`:focus-visible` rule in `globals.css`).
- **Reduced motion**: `prefers-reduced-motion: reduce` disables transitions.
- **Skip link**: the first focusable element on every page is a "Skip to
  main content" link in `AppShell`.
- **Semantic HTML**: landmark elements (`<header>`, `<main>`, `<footer>`,
  `<nav>`) are used in `AppShell` and the landing page.
- **Heading order**: each page has a single `<h1>` and an unbroken heading
  hierarchy.
