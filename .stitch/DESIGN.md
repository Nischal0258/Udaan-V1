# UDAAN Design System

## Brand Core
- **Aesthetic**: Premium, highly-animated, modern, "Apple-style" strict dark mode. High contrast.
- **Background**: `#0a0a0a` (Deep dark)
- **Cards/Surfaces**: `#111111` or glassmorphic (`bg-white/5`, `backdrop-blur-md`)
- **Primary Text**: `text-white`
- **Muted Text**: `text-white/60` or `text-white/70`
- **Border**: `border-white/10` or `border-white/20`

## Typography
- **Headings (Display)**: `Instrument Serif` (using `font-instrument` tailwind class). Massive, elegant sizes (`text-5xl` to `text-8xl`), negative tracking (`tracking-tight`), tight line height (`leading-[0.9]`).
- **Body text**: `Inter` / System Sans (`font-sans`). Clean, readable.

## UI Elements
- **Cards (Bento Grid style)**: Large border radius `rounded-[2rem]`, subtle borders `border border-white/10`, hover gradient overlays.
- **Buttons**:
  - Primary: `bg-white text-black rounded-full px-5 py-2.5 font-semibold hover:bg-white/90 active:scale-95 transition-transform`
  - Secondary: Transparent with `border-white/20`, text `text-white/80`, `rounded-full hover:bg-white/5`
- **Animations**: Heavy use of `framer-motion` for scroll-triggered entrance animations (e.g., `fadeInUp`, `staggerContainer`).

## Design System Notes for Stitch Generation
- ALL generated designs must strictly adhere to a **Dark Mode only** aesthetic (`bg-[#0a0a0a]`).
- Headings MUST use `font-instrument`.
- Body text MUST use `font-sans`.
- Avoid square corners. Heavily utilize large border radii (`rounded-full` for buttons, `rounded-[2rem]` or `rounded-3xl` for cards).
- Never use generic solid color backgrounds for cards; use `#111` with subtle `border-white/10` and `backdrop-blur`.
- Include micro-interactions (e.g., hover states on buttons `active:scale-95`, arrow icons translating on hover).
- Use `framer-motion` for all entrance animations.
- DO NOT use placeholders. Generate production-ready implementations.
