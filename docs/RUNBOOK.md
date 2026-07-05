# Runbook

**Version**: 1.0.0
**Date**: 2026-07-05
**Scope**: Borderless Opportunities v1 (web)

> This document is the operational runbook. It covers day-to-day operations, deploy, monitoring, and incident response. It is the primary on-call reference.

---

## 1. Environment overview

| Environment | URL | Region | Purpose |
| ----------- | --- | ------ | ------- |
| Local | http://localhost:3000 | n/a | Development; MSG91 dev fallback (OTP printed to console); Digilocker sandbox |
| Preview (Vercel) | `https://<git-branch>-<repo-slug>.vercel.app` | Vercel (auto) | PR previews |
| Staging | `https://staging.borderless-opps.in` (custom domain, planned) | `bom1` Mumbai | Pre-production smoke test |
| Production | `https://<custom-domain>` | `bom1` Mumbai + Supabase `ap-south-1` | Live traffic |

The Supabase project is `ap-south-1` (Mumbai) in all environments, with separate Supabase projects per environment (local uses the Supabase CLI's local stack).

---

## 2. Local development

### 2.1 Prerequisites

- Node.js 20 (LTS) via `nvm install 20` or Volta.
- `npm` (or `pnpm` if you prefer; the `package.json` is npm-compatible).
- Docker (for the Supabase local stack).
- The Supabase CLI: `npm install -g supabase`.

### 2.2 First-time setup

```bash
git clone <repo>
cd multi-ai-system
npm install
cp .env.example .env.local
supabase start
supabase db reset         # applies all migrations + seed
npm run db:validate       # cross-file schema validator
npm run dev
```

The dev OTP is printed to the Next.js server console when you click "Send OTP". Use any of the seeded phones to log in.

### 2.3 Daily commands

| Command | What it does |
| ------- | ------------ |
| `npm run dev` | Start the Next.js dev server (Turbopack) on http://localhost:3000 |
| `npm run build` | Production build |
| `npm run start` | Start the production build locally |
| `npm test` | Run the unit + integration test suite (Vitest) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:e2e` | Run the Playwright E2E suite |
| `npm run type-check` | TypeScript type-check (`tsc --noEmit`) |
| `npm run lint` | ESLint |
| `npm run lint:fix` | ESLint with --fix |
| `npm run format` | Prettier write |
| `npm run db:validate` | Cross-file schema validator (DB ↔ TS) |
| `npm run db:types` | Regenerate `src/lib/db.types.ts` from the live DB |
| `supabase db reset` | Drop, re-create, migrate, and seed the local DB |
| `supabase migration new <name>` | Create a new migration file |
| `supabase db push` | Apply local migrations to the remote DB |
| `supabase db diff` | Show the diff between the local DB and the migrations |

### 2.4 Dev fallbacks

- **OTP**: when `MSG91_AUTH_KEY` is unset, the OTP is printed to the server console. The browser still requires you to type it in.
- **Digilocker**: the local Digilocker integration is sandbox-only. Use the seeded test document URIs.
- **Google Gemini**: when `GOOGLE_API_KEY` is unset, the LLM falls back to a stub that returns a deterministic echo. Cost is $0.00/session in this mode.

---

## 3. Deploy to Vercel (production)

### 3.1 Pre-deploy checklist

- [ ] `npm run type-check` is green.
- [ ] `npm run lint` is green.
- [ ] `npm test` is green (375+ tests).
- [ ] `npm run build` is green.
- [ ] `npm run db:validate` is green.
- [ ] The Supabase production project is provisioned (`ap-south-1`).
- [ ] All migrations are applied to the Supabase production DB (`supabase db push --project-ref <ref>`).
- [ ] All env vars are set in the Vercel project (see §3.4).
- [ ] The custom domain is configured in Vercel (optional but recommended).
- [ ] Sentry is configured (`SENTRY_DSN`).
- [ ] The production Digilocker Partner API key is set.
- [ ] The production MSG91 DLT-compliant template is set.

### 3.2 Connect the repo

1. Visit <https://vercel.com/new> and import the GitHub repo.
2. Select the production branch.
3. Override the "Build & Output settings" only if you have a non-default configuration (we don't).
4. Set the env vars (see §3.4).
5. Click "Deploy".

### 3.3 Custom domain

1. In the Vercel project, go to "Settings" → "Domains".
2. Add the custom domain (e.g., `www.borderless-opps.in`).
3. Configure the DNS (CNAME or A) at the registrar to point to Vercel.
4. Wait for the DNS to propagate and the TLS certificate to be issued.
5. Enable HSTS (Vercel default).
6. Add `www.borderless-opps.in` to `next.config.mjs` `images.remotePatterns` if you serve user-uploaded images.

### 3.4 Environment variables

| Variable | Required? | Notes |
| -------- | --------- | ----- |
| `SUPABASE_URL` | Yes | Supabase project URL (`ap-south-1`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (server only) | The service-role key is server-only; never expose to the browser |
| `SUPABASE_ANON_KEY` | Yes (browser) | The anon key is safe to ship to the browser |
| `SESSION_COOKIE_SECRET` | Yes | 32+ random bytes; rotate quarterly |
| `TAX_ID_ENCRYPTION_KEY` | Yes | 32+ random bytes; the key is set per-transaction via `set_config` |
| `MSG91_AUTH_KEY` | Yes (prod) | MSG91 API key; in dev, OTP is printed to the console |
| `MSG91_TEMPLATE_ID` | Yes (prod) | The DLT-compliant template ID |
| `MSG91_SENDER_ID` | Yes (prod) | The 6-character sender ID |
| `DIGILOCKER_PARTNER_ID` | Yes (prod) | Digilocker Partner API client ID |
| `DIGILOCKER_PARTNER_SECRET` | Yes (prod) | Digilocker Partner API client secret |
| `DIGILOCKER_BASE_URL` | Yes (prod) | `https://api.digitallocker.gov.in` (production) |
| `GOOGLE_API_KEY` | Yes | Vertex AI or Google AI Studio key |
| `GOOGLE_GENAI_USE_VERTEXAI` | Yes (prod) | `true` for production (uses Vertex AI `asia-south1`) |
| `AGENT_COST_CAP_USD` | No | Default `0.10`; env-overridable |
| `LANGSMITH_API_KEY` | No | LangSmith tracing; when unset, traces are off |
| `LANGSMITH_TRACING` | No | `true` to enable; required alongside the API key |
| `LANGSMITH_PROJECT` | No | Project name; default `borderless-opps` |
| `NEXT_PUBLIC_SENTRY_DSN` | No | Sentry browser DSN |
| `SENTRY_DSN` | No | Sentry server DSN |
| `LOG_LEVEL` | No | Default `info`; `debug` in dev |
| `CRON_SECRET` | Yes (prod) | A random secret for the v1.1 internal cron endpoints |

Generate secrets with `openssl rand -hex 32`. Do not commit them.

### 3.5 Smoke test after deploy

1. `GET /` returns 200 (landing page).
2. `GET /opportunities` returns 200.
3. `GET /universities` returns 200.
4. `GET /privacy` and `GET /terms` return 200.
5. Sign in with a seeded admin phone and navigate to `/admin/audit-log` — confirm rows render.
6. Trigger a mentor turn on `/mentor` and confirm the SSE stream completes.
7. Trigger a data export from `/settings/privacy` and confirm the JSON downloads.
8. Confirm Sentry receives a test event.
9. Confirm the Supabase `audit_log` has rows for each of the above.

---

## 4. Database operations

### 4.1 Apply migrations

```bash
supabase db push --project-ref <ref>
```

The migrations are applied in order. Each migration is idempotent (uses `IF NOT EXISTS` where possible).

### 4.2 Roll back a migration

There is no automated rollback. To roll back a migration:

1. Create a new migration that reverts the changes (e.g., `DROP TABLE foo;`).
2. Apply the new migration.
3. Document the rollback in the project log.

Always test the rollback on the staging environment first.

### 4.3 Seed

`supabase/seed.sql` seeds 5 universities, 10 opportunities, and 1 platform admin. Re-seeding wipes the data; do not run it against production.

### 4.4 Backup

Supabase provides daily point-in-time recovery (PITR) for the production project. Retention is 7 days. To restore:

1. In the Supabase dashboard, go to "Settings" → "Database" → "Point in time recovery".
2. Select the timestamp and click "Restore".

For a full data export, run `pg_dump` against the production URL.

### 4.5 Connection pool

The default Supabase pooler is sufficient for the v1 traffic profile (estimated 100 concurrent users). If we exceed 1k concurrent users, switch to the transaction-mode pooler by setting `?pgbouncer=true` in the connection string.

---

## 5. Crons (planned for v1.1)

| Cron | Schedule | Endpoint | Purpose |
| ---- | -------- | -------- | ------- |
| `purge-deletions` | Daily 02:00 IST | `POST /api/internal/purge-deletions` | Hard-purges accounts whose 30-day grace period has expired |
| `audit-anomaly-scan` | Daily 03:00 IST | `POST /api/internal/audit-anomaly-scan` | Flags spikes in failed logins, unusual RLS denials, etc. |
| `weekly-digest` | Monday 09:00 IST | `POST /api/internal/weekly-digest` | Sends a weekly summary to the platform admin |

Each cron endpoint is gated by the `CRON_SECRET` env var (sent as `Authorization: Bearer <secret>`). Vercel crons call the endpoint with the same secret.

---

## 6. Incident response (DPDPA §8(6))

### 6.1 Detection

| Signal | Source | Action |
| ------ | ------ | ------ |
| Sentry alert (5xx spike) | Sentry | Page on-call |
| Supabase alert (DB CPU > 80%) | Supabase | Investigate long queries |
| Vercel alert (function timeout) | Vercel | Investigate cold start, slow handler |
| Manual report (user, DPO, third party) | Various | Triage within 1 hour |
| Audit-log anomaly (failed logins from a single IP) | Audit log scanner (v1.1) | Investigate credential stuffing |

### 6.2 Containment

1. Revoke affected sessions: `UPDATE auth.users SET banned_until = now() + interval '24 hours' WHERE phone = '...'` for the affected users, or rotate `SESSION_COOKIE_SECRET` to force a logout of every user.
2. Rotate affected API keys (MSG91, Digilocker, Google) and re-deploy.
3. Take the affected endpoint offline if necessary: set `NEXT_PUBLIC_<feature>_ENABLED=false` and redeploy.
4. Notify the DPO immediately.

### 6.3 Assessment

Classify the breach by:

- **Type**: data exposure, integrity loss, availability loss.
- **Volume**: number of affected principals.
- **Severity**: PII (name, phone, profile), sensitive PII (Digilocker doc, tax ID), or credentials (session token).

DPDPA §8(6) requires notification to the Data Protection Board of India and affected principals within 72 hours. The threshold for "affected principal" notification is any breach involving the principal's PII.

### 6.4 Notification

Within 72 hours of detection:

1. Email `dpo@borderless-opps.in` and the DPO backup.
2. File a report with the Data Protection Board of India via the portal (when available; the rules are still being notified as of 2026-07-05).
3. Email affected principals with: what was breached, what was not, what we are doing, and what they should do (e.g., rotate the OTP for that account).

### 6.5 Post-mortem

Within 30 days:

1. Write a public post-mortem on `/legal/incident-2026-XX-XX`.
2. Update the threat model in `docs/THREAT-MODEL.md` with the new attack vector.
3. Add a regression test that fails on the pre-incident state.

### 6.6 Recent incidents

| Date | Type | Severity | Resolution | Post-mortem |
| ---- | ---- | -------- | ---------- | ----------- |
| n/a  | n/a  | n/a      | n/a        | n/a         |

---

## 7. Test and CI

### 7.1 CI pipeline

`.github/workflows/ci.yml` runs on every push and pull request:

1. `npm ci`
2. `npm run lint`
3. `npm run type-check`
4. `npm run test:unit` (Vitest, all unit + integration tests)
5. `npm run db:validate` (cross-file schema validator)
6. `npm run build` (Next.js production build)

The pipeline is the gate for merging to the production branch.

### 7.2 Local test runs

- Unit + integration: `npm test` (~375 tests, ~30 seconds on a MacBook Pro M1).
- E2E: `npm run test:e2e` (Playwright; ~6 tests, ~2 minutes).
- Combined: `npm test && npm run test:e2e`.

### 7.3 Coverage

`npm test -- --coverage` outputs a coverage report. Targets (not enforced):

| Layer | Target |
| ----- | ------ |
| `src/lib/` | 90% |
| `src/lib/agents/` | 85% |
| `src/app/api/` | 80% |
| UI components | 50% (mostly covered by E2E) |

---

## 8. Observability

| Layer | Tool | Dashboard |
| ----- | ---- | --------- |
| Errors | Sentry | <https://sentry.io> → `borderless-opps/production` |
| Logs | Vercel + pino | Vercel dashboard → "Logs" tab; pino logs are JSON in production |
| Traces (agent) | LangSmith | <https://smith.langchain.com> → project `borderless-opps` |
| Metrics | Vercel + Supabase | Vercel "Analytics" tab; Supabase "Reports" tab |
| Audit log | Supabase | `/admin/audit-log` in the app |

### 8.1 Alerts

| Alert | Threshold | Channel |
| ----- | --------- | ------- |
| 5xx rate | > 1% over 5 minutes | Sentry + on-call email |
| DB CPU | > 80% for 10 minutes | Supabase email |
| Cost cap hit | > 0 (a single turn exceeded the cap) | LangSmith + on-call email |
| Failed login burst | > 50 from a single IP in 5 minutes | Supabase email |
| Disk usage | > 80% of 8 GB | Supabase email |

---

## 9. On-call

- **Primary**: the sole developer (24x7 until v1.1). Use Sentry's `@user` mention.
- **Backup**: none (single-tenant; see `docs/ARCHITECTURE.md` §1).
- **Escalation**: if no response within 4 hours, the Sentry alert is forwarded to the DPO email.
- **Handover**: at the end of every on-call shift, the on-call writes a brief summary to `project-log-YYYY-MM-DD.md` with the open issues and any unfinished work.

---

## 10. Disaster recovery

| Failure | RTO | RPO | Mitigation |
| ------- | --- | --- | ---------- |
| Vercel region down | 4 hours | 0 (re-deploy to another region) | Vercel multi-region (planned for v1.1) |
| Supabase region down | 4 hours | 5 minutes (PITR) | Supabase multi-region (planned for v1.1) |
| Single endpoint bug | 15 minutes | 0 | Roll back the deploy via Vercel |
| Accidental data corruption | 1 hour | 5 minutes (PITR) | Supabase PITR |
| Full DB loss | 8 hours | 24 hours (daily snapshot) | Daily `pg_dump` to a separate S3 bucket |
| Secrets leaked | 1 hour | 0 | Rotate the affected secret and re-deploy |

---

## 11. Useful commands

```bash
# Tail Vercel production logs
vercel logs <production-deployment-url> --prod

# Tail Supabase logs
supabase logs --project-ref <ref> --tail

# Inspect the audit log for a user
psql "$DATABASE_URL" -c "SELECT * FROM audit_log WHERE user_id = '<uuid>' ORDER BY created_at DESC LIMIT 50;"

# Check the current consent state for a user
psql "$DATABASE_URL" -c "SELECT * FROM current_consents WHERE user_id = '<uuid>';"

# Check the deletion queue
psql "$DATABASE_URL" -c "SELECT * FROM account_deletion_queue WHERE status = 'pending' ORDER BY scheduled_for;"

# Check the grievance backlog
psql "$DATABASE_URL" -c "SELECT * FROM grievances WHERE status IN ('open', 'acknowledged', 'in_progress') ORDER BY created_at;"
```

---

## 12. Change log

| Date | Author | Change |
| ---- | ------ | ------ |
| 2026-07-05 | project maintainer | Initial v1 runbook |
