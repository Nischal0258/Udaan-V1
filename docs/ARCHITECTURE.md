# Architecture

**Version**: 1.0.0
**Date**: 2026-07-05
**Scope**: Borderless Opportunities v1 (web)

> This document describes the high-level architecture of the Platform. It is intended for engineers picking up the codebase, for academic evaluation, and for a future v1.1 / v2 reviewer.

---

## 1. Goals and non-goals

### 1.1 Goals

- Help Indian students discover and apply to study, work, scholarship, and professional opportunities abroad.
- Surface personalised recommendations via a multi-agent AI system that is grounded in (a) the student's profile, (b) the student's long-term memory, and (c) the most relevant opportunities in the database.
- Honour the Digital Personal Data Protection Act, 2023 (DPDPA) at every layer: consent capture, audit log, RLS, data-principal rights, grievance redressal.
- Be a credible academic portfolio piece: clean code, version control, tests, accessibility, documentation.

### 1.2 Non-goals (v1)

- Mobile app (v2).
- Multi-language UI (v2; v1 is English only).
- Paid services or any monetisation.
- A formal third-party audit (planned pre-launch).
- Background cron jobs for hard-purge; the schema and helper are in place but the cron is v1.1.

---

## 2. Tech stack

| Layer | Choice | Rationale |
| ----- | ------ | --------- |
| Frontend + API | Next.js 14 (App Router, TypeScript, Tailwind, shadcn/ui) | Single runtime; React Server Components for SSR with low JS; Vercel-native |
| Database | Supabase (Postgres 16 + pgvector) in `ap-south-1` | India data residency; pgvector for semantic retrieval; managed auth + RLS |
| Auth | Supabase Auth + MSG91 Phone OTP | Phone-first is the Indian norm; MSG91 is DLT-compliant |
| Digilocker | Digilocker Partner API (sandbox in dev) | Zero-cost, high-trust document verification for Indian users |
| Multi-agent | LangGraph (TypeScript) with `@langchain/google-genai` | Same runtime as the app; structured tool schemas for sub-agents |
| LLM | Google Gemini 2.5 Flash (default) → 2.5 Pro (escalation) | Cost-effective; long context for RAG; Vertex AI `asia-south1` for production |
| Embeddings | `text-embedding-004` (Google) | 768 dimensions; HNSW index in pgvector |
| OTP | MSG91 | DLT-compliant SMS delivery in India |
| Hosting | Vercel (`bom1` Mumbai) + Supabase Mumbai | India data residency |
| Observability | Sentry (errors) + pino (logs) + LangSmith (agent traces) | Three layers: error reporting, structured logs, agent observability |
| CI/CD | GitHub Actions (`.github/workflows/ci.yml`) | Lint, type-check, test, build on every push |
| Testing | Vitest (unit) + Playwright (E2E) | Standard for the Next.js + TypeScript ecosystem |
| Encryption | `pgcrypto` for tax IDs (per-transaction GUC) | Symmetric encryption with the key never leaving the database |

---

## 3. Logical architecture

```
                          Browser (Next.js client)
                                    │
                                    │  HTTPS (TLS 1.2+)
                                    │
                          Vercel Edge (Mumbai `bom1`)
                                    │
            ┌───────────────────────┼─────────────────────────┐
            │                       │                         │
       RSC + ISR              Route handlers            Static assets
            │                       │
            │                       │
            └──────────┬────────────┘
                       │
                       │  Server-side: cookies, headers, server actions
                       │
                ┌──────┴──────┐
                │   Next.js   │
                │   runtime   │
                │  (Node 20)  │
                └──────┬──────┘
                       │
        ┌──────────────┼──────────────┬──────────────┐
        │              │              │              │
   Supabase       LangGraph        MSG91         Google Gemini
   (ap-south-1)   (in-process)     (HTTPS)       (Vertex AI
                                              asia-south1)
        │
   ┌────┴────┬────────┬────────┬─────────┬─────────┐
   │ users   │profiles│digi-   │tax_ids  │opportun-│ ...
   │         │        │locker  │         │ities    │
   └─────────┴────────┴────────┴─────────┴─────────┘
        RLS on every personal-data table
        FORCE ROW LEVEL SECURITY on every personal-data table
        Audit log on every state change
```

---

## 4. Data model

### 4.1 Tables (17 migrations as of v1)

| Table | Purpose | Migration | RLS |
| ----- | ------- | --------- | --- |
| `users` | 1:1 with `auth.users`; full_name, dob, role, is_minor, is_deleted | 2 | yes |
| `profiles` | academics, target countries, INR budget, English test JSONB, onboarding_completed | 2 | yes |
| `universities` | name, country, slug, website, logo, programs, partnership-since, status | 3 | yes |
| `partnerships` | university_id, type, status, document_url | 3 | yes |
| `opportunities` | title, type, host_university_or_company, country, city, program, deadline, cost, eligibility, language, application_url, tags, embedding (pgvector 768) | 4 | yes |
| `applications` | student_id, opportunity_id, status, applied_at | 5 | yes |
| `agent_sessions` | thread_id, parent_session, messages (JSONB), USD cost, token counts | 6 | yes |
| `audit_log` | append-only; user_id, action, resource_*, metadata, ip_address, user_agent | 7 | yes |
| `consent_records` | append-only; purpose, granted, policy_version, parent_id, ip_address, user_agent | 7 | yes |
| `digilocker_documents` | doc_uri, doc_type, consent_id (FK), document_data (jsonb, NULL on revoke), revoked_at | 8 | yes |
| `tax_id_registry` | jurisdiction, identifier_type, regex, checksum, format_hint, example_masked | 8 | yes |
| `tax_identifiers` | user_id, jurisdiction, identifier_type, encrypted_value (pgcrypto), last4 | 8 | yes |
| `account_deletion_queue` | user_id (UNIQUE), reason, note, requested_at, scheduled_for, status | 13 | yes |
| `agent_memory` | user_id, key, value (jsonb), last_used_at | 16 | yes |
| `grievances` | user_id, subject, body, category, status, resolution_note, assigned_to | 17 | yes |
| `nominees` | user_id, full_name, relationship, email, phone, permissions (text[]), is_active, verified_at | 17 | yes |

### 4.2 Enums (10)

- `user_role` (`student` | `university_admin` | `platform_admin`)
- `intended_program_type`
- `partnership_type` (academic | scholarship | research | exchange | internship | twinning | other)
- `partnership_status` (active | expired | terminated)
- `university_status` (prospect | active | paused | terminated)
- `opportunity_type` (study | work | professional | scholarship)
- `opportunity_status` (draft | published | closed)
- `application_status` (saved | applied | in_review | offer | rejected | withdrawn)
- `session_status` (active | completed | failed | abandoned)
- `consent_purpose` (7 values; see `src/lib/db.types.ts:40`)
- `digilocker_doc_type` (9 values; see `src/lib/db.types.ts:49`)
- `deletion_queue_status` (pending | cancelled | purged | failed)
- `grievance_status` (open | acknowledged | in_progress | resolved | rejected)

### 4.3 SQL functions

- `handle_new_auth_user()` — trigger that creates a `public.users` row when a new `auth.users` row is inserted.
- `set_updated_at()` — trigger helper.
- `is_platform_admin()`, `is_university_admin_of()` — RLS helpers.
- `match_opportunities(query_embedding vector, match_threshold, match_count, country, type)` — pgvector similarity search (used by RAG).
- `match_universities(query_embedding vector, match_threshold, match_count)` — pgvector similarity search over university docs.
- `encrypt_tax_id(value text)` / `decrypt_tax_id(ciphertext bytea)` — pgcrypto wrappers that set the key via `set_config` per-transaction.
- `add_tax_id(...)`, `delete_tax_id(...)`, `admin_decrypt_tax_id(...)` — `SECURITY DEFINER` RPCs that gate tax-id access.

### 4.4 Views

- `current_consents` — collapses the append-only `consent_records` table to the latest row per `(user_id, purpose)`. Used by the consent-withdraw UI.

---

## 5. Application layers

### 5.1 Presentation (Next.js App Router)

- `src/app/(auth)/` — pre-authentication pages (signup).
- `src/app/(authenticated)/` — post-authentication pages with a `Sidebar` and a session-cookie check in the layout.
- `src/app/api/` — route handlers. The route table is the public API surface.
- `src/app/privacy/`, `src/app/terms/` — public legal pages.
- `src/components/` — shared React components (Header, Footer, Sidebar, ThemeToggle, Logo, AppShell).

The `(authenticated)/layout.tsx` is the only gate: it calls `verifySessionCookie()` and redirects to `/signup` on miss. Re-fetching the user row on every request means a privilege revocation takes effect on the next navigation.

### 5.2 Service layer (`src/lib/`)

Each service module exposes pure functions that take a userId, an input, and request metadata (IP, UA), and:

- Run Zod validation at the API boundary.
- Apply business rules.
- Call Supabase via `getServiceClient()` (bypasses RLS) or `getRlsClient()` (respects RLS).
- Mirror every state change to `audit_log`.

The service modules are:

- `auth.ts` — phone-OTP, session, JWT helpers.
- `consent.ts` — consent capture and withdrawal.
- `deletion-queue.ts` — soft-delete + 30-day hard-purge schedule.
- `digilocker.ts`, `digilocker-store.ts` — Digilocker Partner API client + persistence.
- `digilocker-store.ts` — persistence (consent + document row).
- `tax-id-registry.ts`, `tax-id-store.ts` — per-jurisdiction validation + encrypted persistence.
- `profile-store.ts` — profile CRUD with audit log.
- `opportunity-store.ts` — opportunity CRUD with RAG embedding.
- `university-store.ts` — university + partnership CRUD.
- `dashboard.ts` — aggregated dashboard payload.
- `dpdpa.ts` — the six data-principal rights (export, correct, delete, consent-withdraw, grievance, nominee).
- `request.ts` — IP/UA capture.
- `roles.ts` — role enum + helpers.
- `llm.ts` — Gemini Flash / Pro helper.
- `db.ts` — Supabase client helpers.
- `db.types.ts` — TypeScript mirrors of every table.

### 5.3 Multi-agent layer (`src/lib/agents/`)

- `supervisor.ts` — a LangGraph `StateGraph` with 5 nodes: `load_context → classify → enforce_cost → run_agent → finalize → END`. The state is a typed `AgentStateAnnotation`. The graph is also driven imperatively from `runTurn()` so the API route can stream events as they happen.
- `sub-agents.ts` — 4 sub-agents (Matcher, Mentor, Opportunity Researcher, Compliance Guard). Mentor and Researcher are wired to RAG via `retrieveContext()`.
- `intent-router.ts` — deterministic keyword classifier with a `INTENT_TEST_QUERIES` fixture for regression.
- `tool-registry.ts` — 7 typed tools with Zod input schemas; every tool declares its `allowedAgents`.
- `cost-tracker.ts` — per-session USD tracker with a $0.10 default cap.
- `session-store.ts` — `agent_sessions` row writes.
- `embeddings.ts` — `text-embedding-004` helper; `cosineSimilarity` + `l2Normalize` + `assertDimension`.
- `rag.ts` — `retrieveContext()` (semantic + lexical fallback) + `hitsToCitations()` + `buildContextBlock()`.
- `memory.ts` — `agent_memory` CRUD with namespace'd keys.

### 5.4 Data layer (Supabase)

- All access goes through `getServiceClient()` (server-side, bypasses RLS) or `getRlsClient()` (browser-side, respects RLS). The choice is made explicitly in the service module.
- The `audit_log` table is append-only via a trigger; only the database superuser can update or delete.
- RLS is enabled and `FORCE`d on every personal-data table; a non-superuser role can only read/write its own rows.

### 5.5 External integrations

- **MSG91**: Phone OTP delivery. Dev fallback: a 6-digit OTP is printed to the server console when `MSG91_AUTH_KEY` is unset. 30-second cooldown per phone.
- **Digilocker Partner API**: Document fetch. Sandbox mode in dev with synthetic Aadhaar/PAN/10th-marksheet; production mode uses the real Partner API. Documents are redacted before being returned to the UI.
- **Google Gemini (Vertex AI)**: LLM and embedding calls. Production uses Vertex AI `asia-south1`; dev can use the Google AI Studio free tier (no DPA). The `asia-south1` region keeps the LLM call inside India for DPDPA data-residency compliance.
- **LangSmith**: Agent observability. Env-driven; the LangChain SDK auto-instruments `ChatGoogleGenerativeAI` and the StateGraph.

---

## 6. Multi-agent design

### 6.1 Why a supervisor?

End users never make raw LLM API calls. Every student interaction is mediated by a single, audited, cost-capped supervisor. This:

- Centralises the audit trail (`agent_sessions`).
- Centralises the cost cap (one place to enforce the $0.10/session ceiling).
- Centralises the tool-permission policy (one place to declare which sub-agent can call which tool).
- Centralises the prompt-versioning policy (one place to A/B test system prompts).
- Centralises the citation policy (every retrieved opportunity becomes a citation link in the response).

### 6.2 Supervisor state graph

```
   load_context     classify     enforce_cost     run_agent     finalize
        │              │              │              │              │
        ▼              ▼              ▼              ▼              ▼
   { userId,      { intent,      { cost_so_far,  { messages,   { final
     thread,        sub_agent,     projected,     citations,     response,
     history }      policy }       cap_usd }      tool_results } cost }
```

- `load_context` — fetches the user's long-term memory (preferences, goals, constraints).
- `classify` — runs the deterministic keyword-based intent router. Can be replaced with an LLM-based classifier via `route(message, { classify })`.
- `enforce_cost` — checks the running cost against the cap. If exceeded, terminates the turn with a "I've used my budget for this session" message.
- `run_agent` — dispatches to one of the 4 sub-agents. The sub-agent may call tools, retrieve RAG context, and stream messages.
- `finalize` — writes the `agent_sessions` row with the final cost, token count, and message history; emits the `done` event.

### 6.3 Sub-agents

| Sub-agent | Tools it can call | When it's used |
| --------- | ----------------- | -------------- |
| Matcher | list_my_applications, update_application_status, save_opportunity, search_opportunities, get_my_profile | "Where am I in my applications?", "I got an offer from MIT" |
| Mentor | search_opportunities, get_my_profile, list_my_applications, lookup_universities, save_opportunity, update_application_status | "What should I do next?", "Help me plan my MS in CS" |
| Opportunity Researcher | search_opportunities, get_opportunity, get_my_profile, lookup_universities | "Which US universities offer data science MS for 12 LPA budget?" |
| Compliance Guard | get_opportunity, lookup_universities | "How do I withdraw my consent?", "What does DPDPA say about…" |

### 6.4 RAG

`retrieveContext()` is called once per turn for the `mentor` and `researcher` sub-agents:

1. Embed the user's last message via `text-embedding-004` (768-dim).
2. Call the `match_opportunities(query_embedding, threshold, count, country, type)` SQL function with the user's preferred countries and program types as filters.
3. Fall back to a lexical search if the vector call fails (e.g., embedder timeout).
4. Convert the top-K hits to `Citation` records (`/opportunities/{id}`).
5. Splice a `# Retrieved opportunities (RAG)` block into the agent's system prompt.

RAG failures are caught and logged; the turn is not interrupted. The LLM can still answer with general knowledge.

### 6.5 Cost cap

- Default: $0.10/session (env-overridable via `AGENT_COST_CAP_USD`).
- Per-turn estimate: 1 token ~ 4 chars (overestimate is safer for the cap).
- Worst-case Flash: $0.0009/query (well under the $0.05/query target).
- Worst-case Pro: $0.015/query (still under target).
- The cap is enforced in `enforce_cost`; if exceeded, the turn terminates with a polite "I've used my budget for this session" message.

---

## 7. Auth and session model

### 7.1 Signup flow

1. User enters phone number on `/signup`.
2. Frontend calls `POST /api/auth/request-otp` → MSG91 sends a 6-digit OTP (or a dev OTP is printed).
3. User enters OTP.
4. Frontend calls `POST /api/auth/verify-otp` → backend issues a short-lived `otpToken` JWT (HS256, 10-min TTL).
5. User fills the profile form and checks the consent boxes.
6. Frontend calls `POST /api/auth/signup` with the `otpToken` and the consent batch.
7. Backend verifies the `otpToken`, creates the `auth.users` row, races the `handle_new_auth_user` trigger with a 3-attempt retry, updates the `public.users` row with `full_name` and `dob`, inserts an empty `profiles` row, and records the consent batch.
8. Backend issues a `bo_session` cookie (HS256, 7-day TTL).

### 7.2 Session

- `bo_session` is an httpOnly, SameSite=Lax cookie.
- JWT body: `{ userId, role, exp }`.
- `verifySessionCookie()` re-reads the user's `role` from the DB on every read so a privilege revocation takes effect immediately.

### 7.3 Logout

`POST /api/auth/logout` clears the cookie. Idempotent.

### 7.4 Account deletion

`POST /api/auth/delete-account` queues a 30-day soft-delete. `POST /api/auth/cancel-deletion` cancels (user signs in again). After 30 days, a v1.1 cron will hard-purge.

---

## 8. Data-principal rights

See `docs/DPDPA-AUDIT.md` §5 for the flow walkthrough. The implementation is in `src/lib/dpdpa.ts` and the `/api/dpdpa/*` routes.

---

## 9. Observability

| Layer | Tool | What it captures |
| ----- | ---- | ----------------- |
| Errors | Sentry (env: `NEXT_PUBLIC_SENTRY_DSN`) | Unhandled exceptions, 5xx responses |
| Logs | pino (env: `LOG_LEVEL`) | Structured JSON logs; IP, UA, request id |
| Agent traces | LangSmith (env: `LANGSMITH_API_KEY`) | Full LLM call transcripts, tool calls, RAG hits, cost |
| Audit log | `audit_log` table | Every state change with IP, UA, structured metadata |

The `/admin/audit-log` page is the human-readable view over `audit_log`. It is gated by `platform_admin`.

---

## 10. Build and deploy

### 10.1 Local

```bash
git clone <repo>
cd multi-ai-system
npm install
cp .env.example .env.local  # fill in real values
npm run dev
```

### 10.2 CI

`.github/workflows/ci.yml` runs on every push: lint, type-check, build, test.

### 10.3 Production (Vercel)

- Connect the GitHub repo to Vercel.
- Set the env vars in the Vercel dashboard (see `.env.example`).
- Configure the production domain (custom domain is recommended; the default `*.vercel.app` is acceptable for staging).
- See `docs/RUNBOOK.md` §3 for the full deploy procedure.

### 10.4 Database

- Production: Supabase project in `ap-south-1` (Mumbai).
- Apply migrations via the Supabase CLI: `npx supabase db push` (or `psql` against the production URL).
- See `docs/RUNBOOK.md` §2 for the full procedure.

---

## 11. Security architecture

See `docs/THREAT-MODEL.md` and `docs/COMPLIANCE.md`. The high-level pillars are:

1. **Transport**: TLS 1.2+; HSTS.
2. **Storage**: AES-256 at rest; pgcrypto for tax IDs.
3. **Authorization**: HMAC-signed JWTs + RLS + role checks.
4. **Auditability**: every state change mirrored to `audit_log`.
5. **Input validation**: Zod at every API boundary.
6. **Cost control**: per-session USD cap on LLM calls.
7. **Defence in depth**: the API layer checks role, the service layer re-checks, the DB RLS is the last line.

---

## 12. Failure modes and fallbacks

| Failure | Mitigation |
| ------- | ---------- |
| MSG91 down (OTP delivery fails) | Dev fallback prints OTP to console; in production, the user sees a 502 with a "try again" CTA |
| Digilocker Partner API down | The fetch endpoint returns 502 with a "try again" CTA; the audit row is not written |
| Google Gemini unavailable | The agent turn returns a polite "I'm temporarily unavailable" message; the session row is still written with the partial cost |
| Embedder unavailable | `retrieveContext()` falls back to a lexical search; the RAG block is empty but the turn is not interrupted |
| LLM cost cap exceeded | The turn terminates with a polite message; the session row is written with the cap as the final cost |
| User account soft-deleted | Login is blocked; the user sees a "your account is scheduled for deletion" message with a cancel link |
| User hard-deleted | All data subject references are gone; the audit log retains anonymous rows (no user_id resolution) |
