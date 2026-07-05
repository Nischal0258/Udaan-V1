# Threat Model

**Version**: 1.0.0
**Date**: 2026-07-05
**Scope**: Borderless Opportunities v1 (web)
**Methodology**: STRIDE per asset, with a per-finding remediation. Re-assessed at every major release.

> This document is the canonical threat model. It complements `docs/COMPLIANCE.md` (which describes the *what*) and `docs/DPDPA-AUDIT.md` (which describes the *how well*). It is intended for security reviewers and the platform's DPO.

---

## 1. Methodology

We use the **STRIDE** methodology per asset:

- **S**poofing: can an attacker impersonate a user or a service?
- **T**ampering: can an attacker modify data in transit or at rest?
- **R**epudiation: can a user deny having performed an action?
- **I**nformation disclosure: can an attacker read data they shouldn't?
- **D**enial of service: can an attacker take the service down?
- **E**levation of privilege: can an attacker gain more permissions than they should?

For each asset, we identify the threats, the likelihood, the impact, and the mitigation. We then assign a residual risk level.

Risk = Likelihood × Impact.

| Likelihood | Impact | Risk |
| ---------- | ------ | ---- |
| Low | Low | Low |
| Low | Medium | Low |
| Low | High | Medium |
| Medium | Low | Low |
| Medium | Medium | Medium |
| Medium | High | High |
| High | Low | Medium |
| High | Medium | High |
| High | High | Critical |

---

## 2. Assets

| ID | Asset | Location | Sensitivity |
| -- | ----- | -------- | ----------- |
| A1 | Phone number | `users.phone`, Supabase `ap-south-1` | Medium (PII) |
| A2 | Full name, DOB | `users.full_name`, `users.dob` | Medium (PII) |
| A3 | Academic profile (GPA, tests, target countries) | `profiles` | Medium (PII) |
| A4 | Digilocker documents (Aadhaar, PAN, marksheets) | `digilocker_documents` (redacted + metadata; raw is never stored) | High (sensitive PII) |
| A5 | Tax identifiers (SSN, PAN, etc.) | `tax_identifiers` (pgcrypto-encrypted) | High (sensitive PII) |
| A6 | Mentor conversations | `agent_sessions` | Medium (PII + context) |
| A7 | Long-term memory keys | `agent_memory` | Medium (PII) |
| A8 | Session cookie (bo_session) | Browser cookie (HttpOnly, SameSite=Lax) | High (auth) |
| A9 | OTP token (10-min TTL) | Client memory (JWT) | High (auth) |
| A10 | Audit log | `audit_log` (append-only) | Medium (compliance) |
| A11 | Consent records | `consent_records` (append-only) | Medium (compliance) |
| A12 | Grievances | `grievances` | Medium (compliance) |
| A13 | Nominees | `nominees` | Medium (PII) |
| A14 | Service-role key | Vercel env vars | Critical (auth) |
| A15 | Supabase URL + anon key | Browser + Vercel env vars | Medium (public) |
| A16 | MSG91 API key | Vercel env vars | High (auth) |
| A17 | Digilocker Partner API key | Vercel env vars | High (auth) |
| A18 | Google Gemini API key | Vercel env vars | High (auth) |
| A19 | Tax-ID encryption key (per-transaction) | `set_config` in `SECURITY DEFINER` SQL | Critical (auth) |
| A20 | Session cookie secret | Vercel env vars | Critical (auth) |

---

## 3. STRIDE per asset

### A1: Phone number (and A2: name, DOB)

| Threat | Likelihood | Impact | Risk | Mitigation |
| ------ | ---------- | ------ | ---- | ---------- |
| S: an attacker signs up with a victim's phone | Medium | Medium | Medium | OTP proof of possession; the OTP is sent to the phone, so the attacker needs to also control the phone. We log every request with IP and UA. The `/api/auth/request-otp` endpoint rate-limits to 1 per 30 seconds per phone. |
| T: an attacker modifies a phone via the `/api/profile` endpoint | Low | Medium | Low | The `correctionFieldSchema` allow-list in `src/lib/schemas/dpdpa.ts` excludes `phone` from the editable fields. Phone changes go through a separate OTP re-verification flow (planned for v1.1). |
| R: a user denies having signed up | Low | Low | Low | Every signup writes a `signup_completed` audit row with IP and UA. |
| I: an attacker reads another user's name/DOB | Low | Medium | Low | RLS is enabled and `FORCE`d on `users`; the only column a non-admin can read on someone else's row is the `public_profile` view (planned for v1.1) which excludes name/DOB. |
| D: an attacker floods `/api/auth/request-otp` to exhaust MSG91 quota | Medium | Medium | Medium | Rate limit (1 per 30s per phone). Supabase connection pool is unaffected. MSG91 has its own rate limits. |
| E: an attacker elevates their role to `platform_admin` via the API | Low | High | Medium | The `/api/auth/signup` endpoint hard-codes `role: 'student'`. The only way to become `platform_admin` is via a direct DB write (Supabase Studio) by the maintainer. The RLS policies for `users` deny `UPDATE` of `role` to the principal. |

**Residual risk**: Medium (acceptable for v1).

### A3: Academic profile

| Threat | Likelihood | Impact | Risk | Mitigation |
| ------ | ---------- | ------ | ---- | ---------- |
| T: a user modifies another user's profile | Low | Medium | Low | RLS on `profiles` is restricted to `user_id = auth.uid()`. |
| I: a user reads another user's profile | Low | Medium | Low | Same RLS policy. |
| E: a user elevates by changing their own `user_id` in the profile | Low | High | Medium | RLS policies are `WITH CHECK (user_id = auth.uid())`; the update is rejected. |

**Residual risk**: Low.

### A4: Digilocker documents

| Threat | Likelihood | Impact | Risk | Mitigation |
| ------ | ---------- | ------ | ---- | ---------- |
| T: a user modifies the `document_data` to insert a fake Aadhaar | Low | High | Medium | The Digilocker Partner API is the only source of truth; we never accept `document_data` from the client. The `document_data` column is only ever written by the Digilocker fetch handler. RLS denies `UPDATE` of the column. |
| I: a user reads another user's document | Low | High | Medium | RLS denies cross-principal read. The UI only ever reads `document_type`, `doc_uri`, `revoked_at`, and the redacted preview. Raw Aadhaar/PAN is never returned. |
| D: an attacker floods `/api/digilocker/fetch` to exhaust the Digilocker rate limit | Medium | Medium | Medium | Rate limit (20 per user per hour). |
| E: an attacker escalates by inserting a `document_storage` consent for another user | Low | High | Medium | The consent insert is gated by the principal's session; the `user_id` is set from the session, not from the request body. |

**Residual risk**: Medium (acceptable for v1; the redacted-preview-only model is a strong mitigant).

### A5: Tax identifiers

| Threat | Likelihood | Impact | Risk | Mitigation |
| ------ | ---------- | ------ | ---- | ---------- |
| T: a user modifies their own `encrypted_value` directly in the DB | Low | Critical | High | The `tax_identifiers.encrypted_value` column is written only by the `add_tax_id` SQL RPC, which uses `pgp_sym_encrypt` and the `set_config` per-transaction key. Direct DB writes would be plaintext. RLS denies `UPDATE` to the principal. |
| I: a user reads another user's tax identifier | Low | Critical | High | RLS denies cross-principal read. The last-4 is the only column returned to the client. The decrypted value is only returned to `platform_admin` via the `admin_decrypt_tax_id` SQL RPC, which writes a `tax_id_admin_decrypted` audit row. |
| E: a user escalates to `platform_admin` to read another user's tax ID | Low | Critical | High | The role cannot be self-assigned (see A1). The admin decrypt endpoint is double-gated (role check + SQL RPC). |
| D: an attacker exhausts the encryption-key entropy | Very low | Critical | Low | The key is 32+ random bytes from `openssl rand -hex 32`. The per-transaction `set_config` means the key is re-set for every RPC call; there is no long-lived key in memory. |

**Residual risk**: Medium (acceptable for v1; the combination of RLS + per-transaction key + append-only audit is industry-standard).

### A6: Mentor conversations (A7: long-term memory)

| Threat | Likelihood | Impact | Risk | Mitigation |
| ------ | ---------- | ------ | ---- | ---------- |
| I: a user reads another user's conversation | Low | Medium | Low | RLS on `agent_sessions` is restricted to the principal. |
| T: a user modifies their own conversation history | Low | Low | Low | The conversation is append-only; new turns add rows, never modify existing rows. RLS denies `UPDATE` to the principal. |
| E: an LLM is prompt-injected into revealing the principal's PII to another principal | Low | Medium | Low | The supervisor builds the context block per session; the principal's identity is not in the context block. The system prompt is not user-editable. The LLM is told not to share the principal's PII. The session is scoped to a single user. |

**Residual risk**: Low.

### A8: Session cookie (and A9: OTP token)

| Threat | Likelihood | Impact | Risk | Mitigation |
| ------ | ---------- | ------ | ---- | ---------- |
| S: an attacker steals a `bo_session` cookie and impersonates the user | Medium | High | High | HttpOnly (not readable by JS); SameSite=Lax (not sent on cross-site POST); Secure (HTTPS only in production); HSTS enabled. The session JWT is HMAC-signed; the role is re-read on every request. |
| S: an attacker brute-forces the session cookie secret | Very low | Critical | Medium | The secret is 32+ random bytes; the JWT algorithm is HS256. We accept the `alg` is not configurable (no `alg: none` attack). |
| T: an attacker modifies the JWT body | Low | Critical | Low | HMAC signature; any modification invalidates the cookie. |
| R: a user denies having been logged in | Low | Low | Low | Every `login_success` and `login_failed` is audited with IP and UA. |
| D: an attacker floods `/api/auth/verify-otp` to brute-force a 6-digit OTP | Low | High | Medium | The OTP is rate-limited (5 per phone per 10 minutes); the OTP expires in 10 minutes; the OTP is single-use. |
| E: an attacker uses a stolen `bo_session` to call admin endpoints | Medium | High | High | The role is re-read on every request; an admin endpoint checks `role === 'platform_admin'`. The JWT alone is not enough. |

**Residual risk**: Medium (the cookie is the highest-value target; we accept the residual risk pending a SOC 2 audit).

### A10: Audit log (and A11: consent records)

| Threat | Likelihood | Impact | Risk | Mitigation |
| ------ | ---------- | ------ | ---- | ---------- |
| T: an attacker modifies or deletes an audit row | Low | High | Medium | The `audit_log` table has a `BEFORE UPDATE` and `BEFORE DELETE` trigger that raises an exception. The only way to modify is to be the database superuser (used by migrations). |
| I: a user reads another user's audit rows | Low | Medium | Low | RLS denies cross-principal read. The `/admin/audit-log` endpoint is gated by `platform_admin`. |
| R: a user denies having performed an action | Low | Low | Low | The audit log is the canonical record. |
| D: an attacker exhausts the audit-log table | Low | Medium | Low | Supabase has a 8 GB default limit; we have a 7-year retention. The audit log is the most likely table to hit the limit first; we will add a monthly archive to S3 in v1.1. |

**Residual risk**: Low.

### A12: Grievances (and A13: nominees)

| Threat | Likelihood | Impact | Risk | Mitigation |
| ------ | ---------- | ------ | ---- | ---------- |
| I: a user reads another user's grievances | Low | Medium | Low | RLS on `grievances` is `grievances_principal_rw`, restricted to the principal. Admins can read all (via `grievances_admin_read`) and update (via `grievances_admin_update`). |
| T: a user modifies their own grievance to insert a fake resolution | Low | Low | Low | RLS denies `UPDATE` of the body to the principal; the principal can only create or read. |
| E: a user nominates themselves and acts as a nominee | Low | High | Medium | The nominee flow is per-spec; the nominee is a separate principal. The nominee does not gain access to the principal's data until verification (planned for v1.1). |

**Residual risk**: Low (with the v1.1 nominee verification pending).

### A14–A20: Secrets

| Threat | Likelihood | Impact | Risk | Mitigation |
| ------ | ---------- | ------ | ---- | ---------- |
| S: an attacker reads a secret from the Vercel dashboard | Very low | Critical | Medium | The Vercel dashboard requires SSO + MFA + an active session; the audit log on Vercel records every secret read. |
| T: an attacker tampers with a secret in the Vercel dashboard | Very low | Critical | Low | Vercel RBAC + the audit log + the rotation runbook (`docs/RUNBOOK.md` §3.4) make this low-likelihood. |
| I: an attacker reads a secret from a Vercel build log | Low | High | Medium | Vercel redacts known secret env vars from build logs. We use the standard names (`SESSION_COOKIE_SECRET`, `TAX_ID_ENCRYPTION_KEY`, `MSG91_AUTH_KEY`, `DIGILOCKER_PARTNER_SECRET`, `GOOGLE_API_KEY`). |
| D: an attacker triggers a deploy that exposes a secret in the client bundle | Low | Critical | Medium | We lint the codebase to ensure no `process.env.SECRET` is referenced from a client component (the `client-only` ESLint rule; the `next.config.mjs` `env` allow-list is the only `process.env.*` the client can see). |
| E: an attacker escalates by using a leaked service-role key | Low | Critical | High | The service-role key bypasses RLS; we never expose it to the browser (only `SUPABASE_ANON_KEY` is shipped). The service-role key is server-only and audited in the Vercel env var store. If leaked, rotate immediately. |

**Residual risk**: Medium (acceptable for v1; the secrets hygiene is industry-standard and the Vercel audit log is the canonical record).

---

## 4. STRIDE per flow

### 4.1 Signup

| Threat | Mitigation |
| ------ | ---------- |
| S: an attacker signs up with a victim's phone | OTP proof of possession |
| T: an attacker modifies the consent batch to opt out of required purposes | The API rejects the request with `required_consent_missing` (422) |
| R: a user denies having signed up | Audit row + IP + UA |
| I: an attacker reads another user's signup data | RLS on `users`, `profiles`, `consent_records` |
| D: an attacker floods the signup endpoint | Vercel + Supabase rate limits + the OTP cooldown |
| E: an attacker elevates their role | The `role` field is server-set, not client-set |

### 4.2 Login

| Threat | Mitigation |
| ------ | ---------- |
| S: an attacker logs in with a stolen OTP | OTPs are 10-minute single-use; rate-limited |
| T: an attacker tampers with the JWT body | HMAC signature |
| R: a user denies having logged in | Audit row + IP + UA |
| I: an attacker reads another user's session | The session JWT is user-scoped |
| D: an attacker floods the login endpoint | Rate limit + Supabase connection pool |
| E: an attacker uses a stolen session to call admin endpoints | Role is re-read on every request |

### 4.3 Digilocker fetch

| Threat | Mitigation |
| ------ | ---------- |
| S: an attacker fetches a document for another user | The `user_id` is set from the session; cross-user fetch is rejected |
| T: an attacker tampers with the `document_data` | The Digilocker Partner API is the only source of truth; `document_data` is only ever written by the fetch handler |
| R: a user denies having fetched a document | Audit row + the consent row links the fetch to the consent |
| I: an attacker reads another user's document | RLS + the UI never receives raw Aadhaar/PAN |
| D: an attacker floods the Digilocker Partner API | Rate limit (20 per user per hour) |
| E: an attacker bypasses the consent check | The fetch handler rejects the request if there is no matching `document_storage` consent row |

### 4.4 Tax-ID add

| Threat | Mitigation |
| ------ | ---------- |
| T: an attacker inserts a fake tax ID for another user | The `user_id` is set from the session; cross-user insert is rejected |
| T: an attacker stores a tax ID in plaintext | The SQL RPC uses `pgp_sym_encrypt` + the per-transaction key |
| I: an attacker reads another user's tax ID | RLS + the SQL RPC's per-transaction key |
| R: a user denies having added a tax ID | Audit row + the encrypted ciphertext is preserved |
| D: an attacker floods the tax-ID endpoint | Supabase rate limits |
| E: an attacker calls `admin_decrypt_tax_id` without being an admin | The SQL RPC is `SECURITY DEFINER` and checks `is_platform_admin()` |

### 4.5 Mentor turn (POST /api/agent)

| Threat | Mitigation |
| ------ | ---------- |
| S: an attacker uses a stolen session to call the mentor | The session is HttpOnly + SameSite=Lax + role-revalidated |
| T: an attacker prompt-injects the mentor to reveal another principal's data | The supervisor scopes the context block to the current session; the system prompt is not user-editable; the LLM is told not to share the principal's PII |
| I: an attacker reads another principal's session | RLS on `agent_sessions` |
| R: a user denies having sent a message | Audit row + the `agent_sessions` row |
| D: an attacker floods the endpoint to exhaust the LLM budget | Per-session cost cap ($0.10 default); the cost is incremented in real time |
| E: an attacker bypasses the cost cap | The cap is enforced in `enforce_cost` before `run_agent` |

### 4.6 Data export (GET /api/dpdpa/export)

| Threat | Mitigation |
| ------ | ---------- |
| I: an attacker downloads another user's export | The session is user-scoped; the export reads only the current user's rows |
| T: an attacker tampers with the export | The export is generated server-side; the response is `Content-Disposition: attachment` |
| D: an attacker floods the export endpoint to exhaust the DB | Supabase rate limits |

### 4.7 Data correction (POST /api/dpdpa/correct)

| Threat | Mitigation |
| ------ | ---------- |
| T: an attacker modifies a field that should be read-only (e.g., `role`, `is_minor`, `encrypted_value`) | The `correctionFieldSchema` allow-list excludes these fields; the API returns 400 `field_not_editable` |
| R: a user denies having made a correction | The previous value is captured in the audit row |

### 4.8 Data deletion (POST /api/dpdpa/delete)

| Threat | Mitigation |
| ------ | ---------- |
| S: an attacker deletes another user's account | The session is user-scoped; the deletion is for the current user only |
| R: a user denies having requested deletion | Audit row + the 30-day grace period allows the user to cancel |
| D: an attacker floods the deletion endpoint | Supabase rate limits |

### 4.9 Consent withdrawal (POST /api/dpdpa/consent/withdraw)

| Threat | Mitigation |
| ------ | ---------- |
| T: an attacker withdraws a consent that should be required (e.g., `account_creation`) | The consent is append-only; withdrawing `account_creation` is allowed but the user can re-grant. The audit log records every withdrawal. |
| R: a user denies having withdrawn consent | Audit row + the original consent row is preserved (the withdrawal is a new row with `granted: false`) |

### 4.10 Grievance filing (POST /api/dpdpa/grievance)

| Threat | Mitigation |
| ------ | ---------- |
| T: an attacker files a grievance impersonating another user | The `user_id` is set from the session |
| D: an attacker floods the grievance endpoint | Supabase rate limits |

---

## 5. Cross-cutting threats

### 5.1 Supply chain (npm dependencies)

| Threat | Mitigation |
| ------ | ---------- |
| A malicious npm package exfiltrates a secret at build time | `npm ci` (deterministic) + `npm audit` + Dependabot + `package-lock.json` committed |
| A compromised maintainer's account publishes a malicious version | Dependabot alerts + the `engines` field pins the Node version |

### 5.2 CI/CD

| Threat | Mitigation |
| ------ | ---------- |
| An attacker pushes a commit that exfiltrates a secret from the Vercel env vars | The CI runs `npm run lint`, `npm run type-check`, and `npm test`; a unit test asserts that no client component references a server secret |
| An attacker modifies a migration to insert a backdoor | All migrations are PR-reviewed; the migration file diff is part of the PR template |

### 5.3 LLM

| Threat | Mitigation |
| ------ | ---------- |
| The LLM is jailbroken into revealing the principal's PII | The system prompt is not user-editable; the LLM is told not to share the principal's PII; the session is scoped to a single user; the cost cap is enforced before the LLM call |
| The LLM hallucinates an opportunity that doesn't exist | The RAG context block is the source of truth; the LLM is told to cite; the user is told to verify with the issuing institution |
| The LLM leaks the principal's prompt to Google | The Gemini DPA covers this; we minimise the prompt payload; we use Vertex AI `asia-south1` for production |

---

## 6. Findings and risk register

| ID | Threat | Likelihood | Impact | Risk | Status | Remediation |
| -- | ------ | ---------- | ------ | ---- | ------ | ----------- |
| F-1 | Session cookie theft via XSS | Low | High | Medium | Mitigated | HttpOnly cookies; CSP (planned for v1.1) |
| F-2 | LLM prompt injection | Low | Medium | Low | Mitigated | System prompt not user-editable; per-session context block |
| F-3 | Tax-ID key leak via DB backup | Very low | Critical | Low | Mitigated | Supabase backups are encrypted at rest; the per-transaction key is not stored |
| F-4 | Digilocker Partner API key leak | Low | High | Medium | Mitigated | Server-only env var; redacted from build logs |
| F-5 | Service-role key leak | Low | Critical | Medium | Mitigated | Server-only; lint rule prevents client reference |
| F-6 | Nominee self-nomination (pre-verification) | Low | High | Medium | Open | Nominee verification (email/OTP) is a v1.1 deliverable |
| F-7 | Hard-purge cron missing (data lingers past 30 days) | Low | Medium | Low | Open | Daily Vercel cron (planned for v1.1) |
| F-8 | Grievance triage admin UI missing (manual triage via DB) | Medium | Medium | Medium | Open | `/admin/grievances` page (planned for v1.1) |
| F-9 | CSRF (cookie-based auth is vulnerable without CSRF tokens) | Low | High | Medium | Mitigated | SameSite=Lax; double-submit token planned for v1.1 |
| F-10 | Rate limiting on auth endpoints is per-route, not per-IP | Low | Medium | Low | Mitigated | Per-phone cooldown; Supabase pool limit; Vercel edge limits |

---

## 7. Security testing plan

| Test | Frequency | Owner | Status |
| ---- | --------- | ----- | ------ |
| Static analysis (`npm run lint`, `npm run type-check`) | Every push | CI | Active |
| Unit + integration tests (`npm test`) | Every push | CI | Active (375+ tests) |
| E2E tests (`npm run test:e2e`) | Every push | CI | Active |
| RLS isolation test (`tests/integration/rls.test.ts`) | Every push | CI | Active |
| `npm audit` | Weekly | Dependabot | Active |
| Dependency review (manual) | Quarterly | Maintainer | Planned |
| Penetration test (third-party) | Pre-launch + annually | Third-party | Planned |
| SOC 2 Type I | Pre-launch | Third-party | Planned |
| Bug bounty | Post-launch | HackerOne | Planned (post-launch) |

---

## 8. Incident response summary

The full runbook is `docs/RUNBOOK.md` §6. The summary is:

1. **Detect** (Sentry, Supabase, Vercel, manual).
2. **Contain** (revoke sessions, rotate keys, take endpoint offline).
3. **Assess** (classify by type, volume, severity).
4. **Notify** (DPO + Data Protection Board of India + affected principals within 72h).
5. **Post-mortem** (public post-mortem + threat model update + regression test).

---

## 9. Responsible disclosure

If you discover a security vulnerability, please email `security@borderless-opps.in` (PGP key on the website). We commit to:

- Acknowledge within 48 hours.
- Provide a triage update within 7 days.
- Pay a bounty (post-launch) for any reported vulnerability that is reproduced and confirmed.

We do not pursue legal action against good-faith security research.

---

## 10. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Sole developer | project maintainer | 2026-07-05 | All Critical and High threats mitigated; Medium residual risk accepted; F-6, F-7, F-8 tracked for v1.1 |
