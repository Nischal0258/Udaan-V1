# Borderless Opportunities

> A full-stack web platform helping Indian students discover study, work, scholarship, and professional opportunities universally—both at home in India and abroad. Powered by a multi-agent AI system.

**Status**: All 12 of 12 Work Packages complete. The first production release of the platform is feature-complete. See [`docs/V1-CHECKLIST.md`](docs/V1-CHECKLIST.md) for the per-package status and [`docs/DPDPA-AUDIT.md`](docs/DPDPA-AUDIT.md) for the compliance audit.

---

## About

Indian students often struggle to discover credible foreign opportunities (MS programs, scholarships, internships, work programs) in one place. Borderless Opportunities aggregates these into a single, AI-mentored experience. A central multi-agent AI system acts as a personal career mentor, with sub-agents handling matching, opportunity research, document verification, and compliance.

**Built for**: Indian students exploring opportunities within India as well as in the US, UK, EU, and other Asian countries.

---

## Tech Stack

- **Frontend + API**: Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui
- **Database**: Supabase (Postgres + pgvector, Mumbai region)
- **Auth**: Supabase Auth + MSG91 Phone OTP
- **AI**: LangGraph (TypeScript) with Google Gemini 2.5 Flash / 2.5 Pro
- **Document Verification**: Digilocker Partner API
- **Hosting**: Vercel + Supabase Mumbai
- **Testing**: Vitest + Playwright + LangSmith
- **CI/CD**: GitHub Actions

See [docs/V1-CHECKLIST.md](docs/V1-CHECKLIST.md) for the full 12-work-package plan.

---

## Getting Started (local development)

### Prerequisites

- Node.js >= 20
- npm >= 10
- Git

### Setup

```bash
# Clone
git clone <your-repo-url>
cd multi-ai-system

# Install dependencies
npm install

# Copy env template and fill in
cp .env.example .env.local

# Verify Gemini API key works
npm run test:gemini

# Start dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Scripts

| Command               | What it does                   |
| --------------------- | ------------------------------ |
| `npm run dev`         | Start dev server (HMR enabled) |
| `npm run build`       | Production build               |
| `npm run start`       | Run production build           |
| `npm run lint`        | Run ESLint                     |
| `npm run lint:fix`    | Run ESLint with auto-fix       |
| `npm run format`      | Format with Prettier           |
| `npm run type-check`  | TypeScript type check          |
| `npm run test`        | Run unit tests (Vitest)        |
| `npm run test:watch`  | Unit tests in watch mode       |
| `npm run test:e2e`    | Run E2E tests (Playwright)     |
| `npm run test:gemini` | Smoke test for Gemini API key  |

---

## Project Structure

```
.
├── src/
│   ├── app/                # Next.js App Router pages
│   ├── components/         # Reusable React components
│   └── lib/                # Shared utilities (LLM, db, auth, etc.)
├── tests/
│   ├── unit/               # Vitest unit tests
│   └── e2e/                # Playwright E2E tests
├── scripts/                # One-off scripts (e.g. test-gemini)
├── docs/                   # Design docs, ADRs, audit reports
├── logs/                   # Persistent collaboration log
├── .github/
│   └── workflows/          # GitHub Actions CI/CD
└── .env.example            # Environment variable template
```

---

## Documentation

- [docs/V1-CHECKLIST.md](docs/V1-CHECKLIST.md) — 12 work packages with tick-box tracking
- [logs/project-log-2026-07-02.md](logs/project-log-2026-07-02.md) — Full project log, decisions, DPDPA clarification
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — High-level architecture
- [docs/API.md](docs/API.md) — REST + SSE API reference
- [docs/COMPLIANCE.md](docs/COMPLIANCE.md) — DPDPA, IT Act, GDPR, CCPA compliance posture
- [docs/DPDPA-AUDIT.md](docs/DPDPA-AUDIT.md) — Compliance audit (Appendix A)
- [docs/RUNBOOK.md](docs/RUNBOOK.md) — Deploy, ops, incident response
- [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md) — STRIDE per asset
- [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md) — Canonical privacy policy
- [docs/TERMS.md](docs/TERMS.md) — Canonical terms of service
- [docs/DESIGN-TOKENS.md](docs/DESIGN-TOKENS.md) — Design tokens

---

## License

MIT — see [LICENSE](LICENSE).
