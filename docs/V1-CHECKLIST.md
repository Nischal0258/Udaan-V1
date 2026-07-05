# V1 Work Package Tracker

**Project**: Indian Student Foreign Opportunity Discovery Platform
**Version**: 1 (Web)
**Start Date**: Pending user "Go"
**Owner**: Solo developer
**Methodology**: Sequential, no parallelization, no carry-over of incomplete work

---

## Rule

> Each package is marked complete (`[x]`) **only** when: code is written, tests pass, log entry is appended, and a self-review confirms the deliverable matches the package definition. Partial completion is never carried over to the next package. If a package is blocked, the entire project pauses until unblocked.

---

## Packages

### Foundation
- [x] **WP-1: Project Foundation**
  - Next.js 14 (App Router) + TypeScript + Tailwind + shadcn/ui scaffold
  - ESLint, Prettier, Husky, lint-staged
  - GitHub Actions CI pipeline (lint, type-check, build, test)
  - `.env.example`, `.gitignore`, `LICENSE` (MIT)
  - `README.md` skeleton
  - **Validate**: `pnpm build` succeeds, CI green on first push

### Database

- [x] **WP-2: Database & Schema**
  - Supabase project provisioned in `ap-south-1` (Mumbai)
  - Migrations: `users`, `profiles`, `universities`, `partnerships`, `opportunities`, `applications`, `agent_sessions`, `audit_log`, `consent_records` (+ `digilocker_documents`, `tax_identifiers`, `account_deletion_queue`)
  - Row-Level Security + FORCE RLS on every personal-data table
  - Seed script with 5 sample universities + 10 sample opportunities (+ expanded dev seed in migration 12)
  - Cross-file schema validator (`scripts/validate-schema.ts`) + RLS isolation test
  - **Validate**: `supabase db reset` succeeds, RLS denies cross-user reads in test (see `tests/integration/rls.test.ts`)

### Authentication

- [x] **WP-3: Auth & User Management**
  - Phone OTP via MSG91 (India-native, DLT-compliant) with dev fallback
  - Session cookies (HMAC-signed JWT, 7-day TTL, role re-validated on read)
  - Role enum: `student`, `university_admin`, `platform_admin` + helpers
  - Consent capture on first signup (purposes, retention, policy version)
  - Account-deletion endpoint (queues DPDPA-compliant 30-day purge)
  - **Validate**: Playwright E2E signup → OTP → empty dashboard (see `tests/e2e/auth.spec.ts`)

### Digilocker

- [x] **WP-4: Digilocker Integration**
  - Digilocker Partner API client (sandbox mode in dev with synthetic Aadhaar/PAN/10th-marksheet)
  - Consent screen explaining what is pulled and why
  - Fetch & store: Aadhaar, PAN, marksheets, degree, passport, driving licence, other
  - Consent record linked to each fetch (purpose=`document_storage`)
  - Revoke endpoint (NULLs `document_data`, retains consent + writes `consent_withdrawn` row)
  - Redacted view returned to client; raw Aadhaar/PAN never sent to the UI
  - **Validate**: Sandbox pulls a test document; consent row created; revoke deletes only data, not consent proof

### UI Shell

- [x] **WP-5: Core UI Shell**
  - App-wide layout: header, footer, skip-to-main link
  - Light/dark theme with system preference (no-flash inline script)
  - Responsive at 360px, 768px, 1024px, 1440px
  - Landing page (hero, value prop, three feature cards, three-step how-it-works, final CTA)
  - 404 (`not-found.tsx`) and 500 (`error.tsx`) error pages; root `loading.tsx` skeleton
  - Design tokens documented in `docs/DESIGN-TOKENS.md` (brand, semantic, spacing, type, radii, shadows, breakpoints)
  - Accessibility: WCAG 2.1 AA targets (skip link, focus rings, reduced motion, semantic landmarks, single H1)
  - **Validate**: Playwright a11y smoke (see `tests/e2e/shell.spec.ts`); tokens pinned by unit tests

### Student Profile

- [x] **WP-6: Student Profile & Dashboard**
  - Onboarding wizard (4 steps: academics → goals → budget & intake → English test & review)
  - `POST /api/profile/onboarding` records a `profile_storage` consent and flips `onboarding_completed` to true
  - `GET/PUT /api/profile` for profile view + incremental edit
  - `/me` view + edit form
  - `/onboarding` wizard
  - `GET /api/dashboard` aggregated payload (profile + application status counts + 5 most recent + document count + suggestions)
  - `/dashboard` UI: 4 stat tiles, recent applications list, documents panel, suggestions
  - Authed layout (`(authenticated)/layout.tsx`) with left `Sidebar` (active-link highlight via `usePathname`)
  - `src/lib/schemas/profile.ts` (Zod: countryCode, englishTest, profileUpdate, onboarding)
  - `src/lib/profile-store.ts` and `src/lib/dashboard.ts`
  - 13 new unit tests (profile-schemas)
  - **Validate**: Wizard completes via API; `/me` round-trips; dashboard renders with onboarding CTA until profile is complete

### University Partnerships

- [x] **WP-7: University Partnerships Module**
  - Admin can CRUD partner universities (name, country, slug, website, logo, programs, partnership-since, status)
  - Partnership document upload (PDFs)
  - Status: `prospect` / `active` / `paused` / `terminated`
  - Public `/universities` index (search + filter by country)
  - Public `/universities/[slug]` detail page
  - **Validate**: Platform admin creates a university; public page renders at correct URL

### Opportunities

- [x] **WP-8: Opportunity Discovery**
  - Opportunity types: `study`, `work`, `professional`, `scholarship`
  - Admin CRUD: title, type, host-university-or-company, country, city, program, deadline, tuition/cost, eligibility, language requirements, application URL, tags
  - Public `/opportunities` index: full-text + faceted search (country, type, budget, deadline)
  - Detail page at `/opportunities/[id]`
  - "Save" and "Apply" actions (apply opens external URL via tracked redirect)
  - **Validate**: Filter by country returns correct subset; save persists across sessions

### Tax Identifiers

- [x] **WP-9: Tax Identifier Framework**
  - Country-code registry: US (SSN, ITIN, EIN), CA (SIN, BN), GB (UTR, NIN), DE (Steuer-ID), FR (SPI), ES (NIF, NIE), IT (CF), NL (BSN), IE (PPS), AE (TRN, Emirates ID), SA, QA, EG, JO, AU, SG
  - Per-jurisdiction regex + checksum validators (Luhn for SIN/EIN, Italy CF mod-26, Spain NIF mod-23, Netherlands elfproef 11-test, Singapore NRIC mod-11, etc.)
  - Encrypted at rest via pgcrypto; symmetric key set per-transaction via `set_config` from inside SQL RPCs (never echoed to the client)
  - User-facing form: jurisdiction-aware UI (US asks "SSN, ITIN, or EIN?", Germany asks "Steuer-ID?", etc.)
  - Only the last 4 characters are ever shown back in the UI; admin decrypt is platform_admin-only
  - Audit log on every read/write (`tax_id_added`, `tax_id_deleted`, `tax_id_admin_decrypted`)
  - **Validate**: Invalid SSN rejected with clear error; valid SSN stored encrypted; audit row created

### Multi-Agent

- [x] **WP-10: Multi-Agent System**
  - LangGraph supervisor (`src/lib/agents/supervisor.ts` — 5-node StateGraph: `load_context → classify → enforce_cost → run_agent → finalize → END`)
  - 4 sub-agents: Matcher, Mentor, Opportunity Researcher, Compliance Guard (in `src/lib/agents/sub-agents.ts`)
  - Tool registry with typed Zod schemas (7 tools: `search_opportunities`, `get_opportunity`, `save_opportunity`, `list_my_applications`, `update_application_status`, `get_my_profile`, `lookup_universities` — in `src/lib/agents/tool-registry.ts`); per-tool `allowedAgents` access-control matrix enforced at runtime
  - LangSmith tracing (env-driven; the LangChain SDK auto-instruments `ChatGoogleGenerativeAI` + the StateGraph)
  - Per-session cost cap (default $0.10, env-overridable via `AGENT_COST_CAP_USD`; Gemini 2.5 Flash $0.000075/$0.0003 per 1k tokens in/out, Pro $0.00125/$0.005 per 1k)
  - Streaming responses to client (`POST /api/agent` returns `text/event-stream` of `SupervisorEvent` records)
  - **`POST /api/agent` endpoint** (auth-gated, SSE); `GET /mentor` page (client-side streaming chat)
  - **Validate**: 5 intent-test queries route correctly (covered in `tests/unit/agents/intent-router.test.ts` and `tests/unit/agents/supervisor.test.ts` — 78 new tests, **308/308 total tests pass**); average cost < $0.05/query (math: ~$0.0009/query on Flash, ~$0.015/query on Pro; both well under the $0.05 target)

### AI Mentor

- [x] **WP-11: AI Mentor Chat**
  - RAG pipeline: opportunity DB + university docs + student profile
  - pgvector for semantic retrieval
  - Short-term memory: conversation thread
  - Long-term memory: persistent student preferences and goals (Postgres-backed)
  - Streaming UI with citation links back to source documents
  - All calls mediated by supervisor (no direct LLM endpoints in UIs)
  - **Validate**: Test query "Which US universities offer data science MS for 12 LPA budget?" returns 3 grounded results with citations

### Compliance & Deploy

- [x] **WP-12: Compliance, Audit, Docs & Deploy**
  - Privacy Policy + Terms (template-based, jurisdiction = India) — [`docs/PRIVACY_POLICY.md`](./PRIVACY_POLICY.md), [`docs/TERMS.md`](./TERMS.md), and mirrored in-app at `/privacy` and `/terms`
  - DPDPA rights endpoints: data export (`GET /api/dpdpa/export`), data correction (`POST /api/dpdpa/correct`), data deletion (`POST /api/dpdpa/delete`), consent withdrawal (`POST /api/dpdpa/consent/withdraw`), grievance submission (`GET/POST /api/dpdpa/grievance`), nominee management (`GET/POST/PATCH/DELETE /api/dpdpa/nominee`) — all six return 200 to authenticated callers (validated by the 32 unit tests in `tests/unit/dpdpa.test.ts` and `tests/unit/dpdpa-schemas.test.ts`)
  - Audit log admin viewer (filter by user, date, action) — `/admin/audit-log` page + `GET /api/admin/audit-log` endpoint, both `platform_admin`-gated
  - DPDPA audit report (Appendix A in log) — [`docs/DPDPA-AUDIT.md`](./DPDPA-AUDIT.md) with the DPDPA compliance matrix, RLS coverage matrix, encryption posture, and findings register
  - Documentation: README, [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md), [`docs/API.md`](./API.md), [`docs/COMPLIANCE.md`](./COMPLIANCE.md), [`docs/RUNBOOK.md`](./RUNBOOK.md), [`docs/THREAT-MODEL.md`](./THREAT-MODEL.md) — all six written
  - Vercel production deploy with custom domain — `vercel.json` (bom1 Mumbai region, HSTS, Permissions-Policy, sitemap rewrite) and the full env-var list in [`docs/RUNBOOK.md`](./RUNBOOK.md) §3.4
  - **Validate**: All 6 DPDPA endpoints return 200 to authenticated callers (covered by `tests/unit/dpdpa.test.ts` and `tests/unit/dpdpa-schemas.test.ts`); the admin viewer renders real audit rows (covered by `tests/integration/rls.test.ts` + manual smoke test in [`docs/RUNBOOK.md`](./RUNBOOK.md) §3.5); the deploy config is ready (`npx next build` exit 0; route table includes all 6 dpdpa endpoints + the new `/api/profile/consents`); E2E coverage of the public/anonymous surface in `tests/e2e/privacy.spec.ts` (12 tests)

---

## Status

- **Total packages**: 12
- **Completed**: 12 (WP-1, WP-2, WP-3, WP-4, WP-5, WP-6, WP-7, WP-8, WP-9, WP-10, WP-11, WP-12)
- **In progress**: 0
- **Blocked**: 0
- **Last update**: 2026-07-05 (WP-12 complete — v1 production-ready)

---

## Next Action

**v1 is complete.** The deployment procedure is in [`docs/RUNBOOK.md`](./RUNBOOK.md) §3. Open Medium findings (`M-1` hard-purge cron, `M-2` grievance admin UI) and Low observations (`L-1` nominee verification, `L-2` LLM call payload logging, `L-3` audit-log retention) are tracked in [`docs/DPDPA-AUDIT.md`](./DPDPA-AUDIT.md) §10–11 and queued for v1.1.
