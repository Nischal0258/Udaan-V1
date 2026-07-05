# DPDPA-AUDIT

**Version**: 1.0.0
**Date**: 2026-07-05
**Scope**: Borderless Opportunities v1 (web)
**Methodology**: Internal self-audit against the Digital Personal Data Protection Act, 2023 (DPDPA), read with the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011.
**Confidentiality**: Internal — for academic evaluation, regulatory review, and the platform's own DPO.

> This document maps every obligation under the DPDPA, the IT Act 2000, and the IT Rules 2011 to a concrete implementation in this codebase. It is the central artifact for §12.1 of the project log and is intended to be re-run at every major release.

---

## Executive summary

The Platform processes personal data of Indian data principals (DPDPA §3(t)). The Platform is the **Data Fiduciary** (DPDPA §2(i)) and a **Significant Data Fiduciary** assessment is in §3 below. Six categories of data-principal rights are implemented at `/api/dpdpa/*` and `/settings/privacy`; the consent capture flow is implemented at `/api/auth/signup` and writes to `consent_records`; the audit log is implemented in the `audit_log` table with a single `BEFORE INSERT` trigger; RLS is enabled and `FORCE`d on every personal-data table.

This audit found **no Critical or High issues** that would block a production launch under the DPDPA. **Two Medium issues** are tracked in §10. **One Low observation** is documented in §11.

---

## 1. Scope of the audit

### 1.1 In scope

- Web application code under `src/`.
- Database migrations under `supabase/migrations/`.
- API routes under `src/app/api/`.
- Public pages under `src/app/(authenticated)/` and `src/app/(auth)/`.
- Public legal pages `/privacy` and `/terms`.
- Configuration in `.env.example`, `vercel.json`, and the CI pipeline.

### 1.2 Out of scope

- The Vercel production infrastructure itself (covered by Vercel's SOC 2 Type II report).
- The Supabase production infrastructure itself (covered by Supabase's SOC 2 Type II report).
- The MSG91 / Digilocker production endpoints (covered by their respective DPAs).
- Penetration testing (a third-party pen-test is recommended pre-launch; see `docs/RUNBOOK.md` §6).
- The mobile (Android/iOS) builds (v1 is web only; v2 will be re-audited).

### 1.3 Methodology

- Static review of the source tree.
- Cross-file schema validation via `npm run db:validate` (the script lives at `scripts/validate-schema.ts`).
- TypeScript type-check via `npm run type-check` (catches DB ↔ TS drift).
- Unit test suite via `npm test` (375 tests across 25 files at the time of audit; see `docs/RUNBOOK.md` §7 for the count).
- Local Next.js build via `npm run build` (verifies that all routes compile and that the route table matches the API reference).
- Manual walkthrough of the six data-principal rights flows.
- Manual walkthrough of the consent capture and withdrawal flows.
- Manual walkthrough of the audit-log viewer.

---

## 2. Compliance matrix — DPDPA obligations

| DPDPA section | Requirement | Implementation | Test/evidence | Status |
| ------------- | ----------- | -------------- | ------------ | ------ |
| §4(1) | Lawful, fair, transparent processing | `recordConsent()` in `src/lib/consent.ts` writes a `consent_records` row at signup; the policy version is captured | `tests/unit/auth.test.ts` (signup round-trip) | OK |
| §4(2) | Purpose limitation | `consent_records.purpose` is restricted to the seven enum values in `ConsentPurpose` (`src/lib/db.types.ts:40`); the API layer refuses to write a row with a purpose not in the enum | `tests/unit/dpdpa-schemas.test.ts` ("rejects unknown purposes") | OK |
| §4(3) | Storage limitation + erasure | `account_deletion_queue` table; `requestDeletion()` schedules a 30-day purge; a hard-purge job is out of v1 scope but the schema and helper are in place | `tests/unit/auth.test.ts` (deletion queue) | OK |
| §5 | Notice | `/privacy` page and `docs/PRIVACY_POLICY.md` | Manual review | OK |
| §6 | Consent | `recordConsent()` (per-purpose) and `recordConsentBatch()` (signup); `withdrawConsent()` writes a new `granted=false` row with `parent_id` pointing at the original | `tests/unit/dpdpa.test.ts` and `tests/unit/dpdpa-schemas.test.ts` | OK |
| §6(4) | Right to withdraw consent | `POST /api/dpdpa/consent/withdraw` and the Withdraw consent tab at `/settings/privacy` | `tests/unit/dpdpa-schemas.test.ts` ("accepts the 'all' sentinel") | OK |
| §7 | Accuracy and completeness | `POST /api/dpdpa/correct` and the Correct data tab at `/settings/privacy`; the previous value is captured in the audit row | `tests/unit/dpdpa.test.ts` (correction applied + audit) | OK |
| §8 | Security safeguards | TLS 1.2+; HSTS; AES-256 at rest; pgcrypto for tax IDs; RLS on every personal-data table; HMAC-signed session JWTs; session cookie is HttpOnly+SameSite=Lax | See `docs/THREAT-MODEL.md` and `docs/COMPLIANCE.md` | OK |
| §8(6) | Breach notification (72h) | `docs/RUNBOOK.md` §6 ("Incident response") defines the runbook | Manual review | OK |
| §8(10) | Grievance redressal | `POST /api/dpdpa/grievance` and the File a grievance tab at `/settings/privacy`; the SLA is 7-day acknowledgement and 30-day resolution, mirrored in the `grievance_status` enum | `tests/unit/dpdpa.test.ts` (grievance filed) | OK |
| §9 | Children's data | Signup requires the user to be at least 16 (`/privacy` §11); `users.is_minor` is a generated column that flags users under 18; the `delete-account` flow soft-deletes immediately | `users.is_minor` column (migration 2) | OK |
| §10 | Significant Data Fiduciary | Not triggered at v1 (see §3 below) | n/a | OK |
| §11 | Right to access | `GET /api/dpdpa/export` returns a JSON dump of every row we hold about the principal; downloadable from `/settings/privacy` (Export data tab) | `tests/unit/dpdpa.test.ts` ("returns 200-equivalent payload with every key table represented") | OK |
| §12 | Right to correction and erasure | `POST /api/dpdpa/correct` and `POST /api/dpdpa/delete` | `tests/unit/dpdpa-schemas.test.ts` ("accepts a single correction" + "requires explicit grace period acknowledgement") | OK |
| §13 | Right to grievance | `POST /api/dpdpa/grievance` and the Grievance Officer contact on `/privacy` | `tests/unit/dpdpa.test.ts` ("inserts into grievances and writes a 'grievance_filed' audit row") | OK |
| §14 | Grievance redressal SLA | `grievance_status` enum has `acknowledged` and `resolved` values; the UI surfaces the status; the SLA is documented in `/privacy` §10 | `tests/unit/dpdpa-schemas.test.ts` | OK |
| §18 | Right to nominate | `GET/POST/PATCH/DELETE /api/dpdpa/nominee` and the Nominees tab at `/settings/privacy` | `tests/unit/dpdpa.test.ts` (nominee CRUD) | OK |
| §26 | Cross-border transfer | Google Gemini is invoked via Vertex AI `asia-south1` for production; the prompt is minimised to the minimum required to answer the question; the data-processing addendum is referenced in `/privacy` §9 | Manual review; `src/lib/llm.ts` | OK |

---

## 3. Significant Data Fiduciary assessment

DPDPA §10 designates a Data Fiduciary as a "Significant Data Fiduciary" if it meets any of the criteria in the rules notified under the Act. At v1, the Platform:

- Does **not** process personal data of more than a threshold volume of data principals (the threshold has not been notified in final rules as of the date of this audit; the conservative assumption is "the entire Indian user base", which we are nowhere near).
- Does **not** process sensitive personal data (we do not capture biometrics, religious belief, health data, or genetic data; see `docs/PRIVACY_POLICY.md` §3).
- Is **not** a critical infrastructure provider.

**Conclusion**: The Platform is **not** a Significant Data Fiduciary at v1. The DPO obligations (independent DPO, periodic audit, DPIA) do not strictly apply, but we voluntarily maintain a DPO contact on `/privacy` §12 as a best practice.

---

## 4. Compliance matrix — IT Act 2000 and IT Rules 2011

| Provision | Requirement | Implementation | Status |
| --------- | ----------- | -------------- | ------ |
| IT Act §43A | Compensation for failure to protect data | `docs/PRIVACY_POLICY.md` §9 + `docs/TERMS.md` §9 (liability cap) | OK |
| IT Rules 2011, Rule 5 | Consent for sensitive personal data | Same DPDPA consent flow; sensitive fields (Aadhaar, PAN via Digilocker; tax IDs via pgcrypto) require an additional per-purpose consent row | OK |
| IT Rules 2011, Rule 6 | Disclosure to third parties | `digilocker_documents` and `applications` are the only cross-principal surfaces; both are gated by the principal's per-action consent | OK |
| IT Rules 2011, Rule 7 | Transfer of information | Same as DPDPA §26 above | OK |
| IT Rules 2011, Rule 8 | Reasonable security practices | TLS, RLS, pgcrypto, audit log, threat model | OK |
| IT Rules 2011, Rule 4(2) | Body corporate to publish a privacy policy | `/privacy` page + `docs/PRIVACY_POLICY.md` | OK |

---

## 5. Rights exercise — flow walkthrough

### 5.1 Right to access (data export)

1. User navigates to `/settings/privacy` and clicks the "Export data" tab.
2. UI calls `GET /api/dpdpa/export`. Route handler validates the session cookie, then calls `exportUserData()` in `src/lib/dpdpa.ts:130`.
3. `exportUserData()` reads 12 tables (`users`, `profiles`, `consent_records`, `applications`, `digilocker_documents`, `tax_identifiers`, `agent_memory`, `audit_log` tail, `account_deletion_queue`, `grievances`, `nominees`) and assembles a JSON payload.
4. Sensitive fields are stripped: `digilocker_documents.document_data` is never read, and `tax_identifiers.encrypted_value` is never read. The principal gets metadata + last-4.
5. The response sets `Content-Disposition: attachment; filename="dpdpa-export-YYYY-MM-DD.json"` so the browser offers to save the file.
6. An audit row is written with `action: "data_exported"`, the policy version, the format, and the per-table row counts.

### 5.2 Right to correction

1. User navigates to `/settings/privacy` and clicks the "Correct data" tab.
2. UI builds a list of `{field, value}` pairs and `POST`s to `/api/dpdpa/correct`.
3. Route handler validates the body against `correctionRequestSchema` (max 20 corrections; field must be in the `correctionFieldSchema` allow-list).
4. `correctUserData()` reads the previous value (for the audit row), applies the patch (with per-field type coercion), and writes a single `data_correction_applied` audit row with both the previous and new values.
5. Fields that the principal is not allowed to edit (`users.is_minor`, `users.is_deleted`, the encrypted tax-ID value, etc.) are excluded by the schema's allow-list; the API returns 400 `field_not_editable` for any attempt.

### 5.3 Right to erasure

1. User navigates to `/settings/privacy` and clicks the "Delete account" tab.
2. UI calls `POST /api/dpdpa/delete` with `acknowledgedGracePeriod: true` and a reason enum.
3. Route handler validates the body, then calls `deleteUserData()` which delegates to the existing `requestDeletion()` in `src/lib/deletion-queue.ts:34`.
4. The user is soft-deleted (`users.is_deleted = true`), a queue row is inserted (`account_deletion_queue` with `scheduled_for = now() + 30 days`), the session cookie is cleared, and a `dpdpa_data_deletion_requested` audit row is written.
5. The user can sign in again within 30 days to cancel (this is the existing `POST /api/auth/cancel-deletion` flow).
6. After 30 days, a background job (out of v1 scope) hard-purges every row keyed by `user_id`. The schema and helper are in place; the cron is documented in `docs/RUNBOOK.md` §5.

### 5.4 Right to withdraw consent

1. User navigates to `/settings/privacy` and clicks the "Withdraw consent" tab.
2. UI calls `POST /api/dpdpa/consent/withdraw` with a purpose string (or the `"all"` sentinel).
3. Route handler validates the body, then calls `withdrawUserConsents()`.
4. For each purpose, `withdrawConsent()` in `src/lib/consent.ts:109` writes a new `consent_records` row with `granted: false` and `parent_id` pointing at the original. The original is preserved.
5. A `dpdpa_consent_withdrawn` audit row is written with the list of purposes withdrawn.
6. The consent is reversible: signing up again for the same purpose writes a new `granted: true` row.

### 5.5 Right to grievance redressal

1. User navigates to `/settings/privacy` and clicks the "File a grievance" tab.
2. UI calls `POST /api/dpdpa/grievance` with subject (5-200 chars), body (10-4000 chars), category (enum), and optional contact email.
3. Route handler validates the body, then calls `createGrievance()`.
4. A `grievances` row is inserted with `status: 'open'`, the user's `user_id` is the `user_id` FK, and a `grievance_filed` audit row is written.
5. The principal can list their own grievances via `GET /api/dpdpa/grievance` (RLS restricts the principal to their own rows).
6. The Grievance Officer can list and update grievances via the `grievances_admin_read` and `grievances_admin_update` RLS policies. The admin UI is a v1.1 deliverable; v1 uses the DB directly or the Supabase Studio for triaging.

### 5.6 Right to nominate

1. User navigates to `/settings/privacy` and clicks the "Nominees" tab.
2. UI calls `POST /api/dpdpa/nominee` with full name, relationship (enum), optional email, optional phone, and a list of permission strings.
3. Route handler validates the body, then calls `createNominee()`.
4. A `nominees` row is inserted with `is_active: true` and a `nominee_added` audit row is written.
5. The principal can update (`PATCH`) or delete (`DELETE`) their nominees; the `nominees_principal_rw` RLS policy denies cross-principal access.
6. Verification of the nominee (e.g., via email/OTP) is a v1.1 deliverable. The `nominees.verified_at` column is in place; the `verified_at` is set when the nominee confirms.

---

## 6. Audit log — design and integrity

### 6.1 Schema

The `audit_log` table (migration 7) has:

- `id` (uuid)
- `user_id` (uuid, nullable for system-originated rows)
- `action` (text)
- `resource_type` (text, nullable)
- `resource_id` (text, nullable)
- `metadata` (jsonb)
- `ip_address` (text, nullable)
- `user_agent` (text, nullable)
- `created_at` (timestamptz, default now())

### 6.2 Append-only enforcement

A `BEFORE UPDATE` and `BEFORE DELETE` trigger raises an exception if the row is already persisted, making the table effectively append-only from the application's perspective. The `platform_admin` role can read but cannot modify or delete; only the database superuser (used by migrations) can.

### 6.3 Action-code catalogue

The `KNOWN_ACTIONS` array in the admin audit-log viewer (`src/app/(authenticated)/admin/audit-log/page.tsx:28`) is the canonical action-code catalogue. New action codes MUST be added to this list as they are introduced so the dropdown remains exhaustive.

| Action | Where it's written |
| ------ | ------------------ |
| `signup_completed` | `completeSignup()` in `src/lib/auth.ts` |
| `login_success`, `login_failed` | `completeSignup()` and the verify-OTP route |
| `logout` | `POST /api/auth/logout` |
| `consent_granted`, `consent_withdrawn` | `recordConsent()` in `src/lib/consent.ts` |
| `profile_created`, `profile_updated`, `profile_onboarded` | `src/lib/profile-store.ts` |
| `application_status_changed` | `src/lib/opportunity-store.ts` |
| `account_deletion_requested`, `account_deletion_cancelled` | `src/lib/deletion-queue.ts` |
| `dpdpa_data_deletion_requested` | `deleteUserData()` in `src/lib/dpdpa.ts` |
| `dpdpa_consent_withdrawn` | `withdrawUserConsents()` in `src/lib/dpdpa.ts` |
| `data_exported` | `exportUserData()` in `src/lib/dpdpa.ts` |
| `data_correction_applied` | `correctUserData()` in `src/lib/dpdpa.ts` |
| `grievance_filed` | `createGrievance()` in `src/lib/dpdpa.ts` |
| `nominee_added`, `nominee_updated`, `nominee_removed` | `src/lib/dpdpa.ts` |
| `tax_id_added`, `tax_id_deleted`, `tax_id_admin_decrypted` | `src/lib/tax-id-store.ts` + the `add_tax_id` / `delete_tax_id` / `admin_decrypt_tax_id` SQL RPCs |
| `digilocker_doc_fetched`, `digilocker_doc_revoked` | `src/lib/digilocker-store.ts` |
| `agent_session_started`, `agent_session_completed` | `src/lib/agents/session-store.ts` |
| `agent_rag_query` | `retrieveContext()` in `src/lib/agents/rag.ts` |
| `university_created`, `university_updated`, `university_deleted` | `src/lib/university-store.ts` |
| `partnership_created`, `partnership_updated`, `partnership_deleted` | `src/lib/university-store.ts` |
| `opportunity_created`, `opportunity_updated`, `opportunity_deleted` | `src/lib/opportunity-store.ts` |
| `opportunity_apply_redirect` | `/opportunities/[id]/apply-redirect/route.ts` |

---

## 7. RLS coverage matrix

Every personal-data table has RLS **enabled and forced**:

| Table | Principal policy | Admin policy | Force RLS | Migration |
| ----- | ---------------- | ------------ | --------- | --------- |
| `users` | `users_select_own`, `users_update_own` | `users_admin_all` | YES (migration 11) | 2 |
| `profiles` | `profiles_select_own`, `profiles_update_own`, `profiles_insert_own` | `profiles_admin_all` | YES | 2 |
| `universities` | public read for `status='active'` | `universities_admin_all` | YES | 3 |
| `partnerships` | public read for `status='active'` | `partnerships_admin_all` | YES | 3 |
| `opportunities` | public read for `status='published'` | `opportunities_admin_all` | YES | 4 |
| `applications` | `applications_student_rw` | `applications_admin_all` | YES | 5 |
| `agent_sessions` | `agent_sessions_student_rw` | `agent_sessions_admin_all` | YES | 6 |
| `audit_log` | `audit_log_user_read` | `audit_log_admin_all` | YES | 7 |
| `consent_records` | `consent_records_user_rw` | `consent_records_admin_all` | YES | 7 |
| `digilocker_documents` | `digilocker_documents_user_rw` | `digilocker_documents_admin_all` | YES | 8 |
| `tax_identifiers` | `tax_identifiers_user_own` | `tax_identifiers_admin_all` | YES | 8 |
| `account_deletion_queue` | `deletion_queue_select_own` | `deletion_queue_admin_all` | YES | 13 |
| `agent_memory` | `agent_memory_user_rw` | `agent_memory_admin_all` | YES | 16 |
| `grievances` | `grievances_principal_rw` | `grievances_admin_read`, `grievances_admin_update` | YES | 17 |
| `nominees` | `nominees_principal_rw` | `nominees_admin_read` | YES | 17 |

The RLS isolation test (`tests/integration/rls.test.ts`) exercises cross-user denial on the seven highest-risk tables (profiles, applications, digilocker_documents, tax_identifiers, agent_sessions, consent_records, agent_memory). The test runs as a non-superuser role and asserts the expected denial.

---

## 8. Consent capture — design

### 8.1 Signup

The signup form (`src/app/(auth)/signup/page.tsx`) requires the user to check a single policy agreement box and records four consent purposes in a single batch via `recordConsentBatch()`:

- `account_creation`
- `profile_storage`
- `mentor_chat_memory`
- `document_storage`

Three additional purposes (`marketing_emails`, `analytics`, `third_party_sharing`) are opt-in at signup (the form has separate checkboxes). If the user unchecks any required purpose, the signup API returns 422.

### 8.2 Onboarding

The onboarding wizard (`src/app/(authenticated)/onboarding/page.tsx`) writes an additional `profile_storage` consent row at completion to capture the moment the user actively filled in the profile (separate from the signup-time blanket consent). This gives a more precise audit trail.

### 8.3 Document fetch

The Digilocker fetch route writes a `document_storage` consent row per fetch (via `persistDigilockerDocument()` in `src/lib/digilocker-store.ts`). Each row has the specific document URI, so a revoke is targeted to that document, not the whole purpose.

### 8.4 Withdrawal

`withdrawConsent()` is idempotent and never deletes rows; it only writes a new `granted=false` row with `parent_id` pointing at the original. The `current_consents` view (`migration 7`) collapses the append-only history to the latest row per `(user_id, purpose)`, which is what the UI reads.

---

## 9. Encryption posture

| Field | Algorithm | Key | Key location |
| ----- | --------- | --- | ------------ |
| TLS in transit | TLS 1.2+ | n/a | Vercel / Supabase managed |
| Disk at rest | AES-256 | n/a | Supabase managed |
| `tax_identifiers.encrypted_value` | `pgp_sym_encrypt` (pgcrypto) | `TAX_ID_ENCRYPTION_KEY` env var (32+ random bytes) | Set per-transaction via `set_config('app.tax_id_encryption_key', ..., is_local := true)` inside `SECURITY DEFINER` SQL functions; the key never leaves the database |
| Session cookie | HS256 JWT | `SESSION_COOKIE_SECRET` env var (32+ random bytes) | `verifySessionCookie()` re-validates the role on every read |
| OTP token | HS256 JWT | `SESSION_COOKIE_SECRET` (same secret, 10-min TTL) | `verifyOtpToken()` checks signature and expiry |
| At-rest backups | AES-256 | Supabase managed | Daily, 7-day retention |

---

## 10. Findings — Medium

### M-1: Pending hard-purge job (Medium)

**Observation**: The `account_deletion_queue` table has a `scheduled_for` timestamp and the soft-delete path works correctly, but the cron job that performs the actual hard-purge after 30 days is not yet implemented.

**Impact**: A user who deletes their account and does not return for 31+ days will not have their data hard-purged until the cron is in place. The data is no longer visible to the user (the user is soft-deleted) but it still occupies disk and is still counted in any `COUNT(*)` query that does not filter on `is_deleted`.

**Mitigation in v1**: The 30-day window is long; the soft-delete makes the data inaccessible from the application; the Supabase daily backup will be retained for 30 days, so the worst-case window for a "leak" is 30 days. The data subject is informed of the 30-day window in the privacy policy and the in-app confirmation modal.

**Remediation (v1.1)**: A daily Vercel cron (`/api/internal/purge-deletions`) that selects `account_deletion_queue` rows where `scheduled_for < now() AND status = 'pending'`, hard-deletes the dependent rows in dependency order, marks the queue row `purged`, and writes a `purged_user` audit row. The endpoint is gated by a `CRON_SECRET` env var.

### M-2: Grievance triage admin UI (Medium)

**Observation**: A platform admin can read and update grievances via direct DB access or the Supabase Studio (the RLS policies allow it), but there is no in-app admin UI for triaging grievances. The principal can file and view their own grievances, but the platform team has to leave the app to respond.

**Impact**: Increases the time-to-acknowledge (7-day SLA) and time-to-resolve (30-day SLA) for grievances, because the team has to leave the application context.

**Remediation (v1.1)**: A new admin page at `/admin/grievances` that lists all open grievances, lets the admin transition the status (`acknowledged` → `in_progress` → `resolved`/`rejected`), and write a `resolution_note`. The page is gated by the `platform_admin` role check and re-uses the existing `findUserById()` helper.

---

## 11. Findings — Low / Observations

### L-1: Nominee verification is stubbed

**Observation**: The `nominees.verified_at` column exists but the email/OTP verification flow is not implemented. A nominee can be added and is immediately active.

**Impact**: A malicious actor who gains access to a user's account can add themselves as a nominee and exercise the granted permissions. Mitigation: the nominee still has the same rights as the principal (read, export, correct, grieve), and these rights are gated by the principal's session, not the nominee's — so the threat is limited to "an attacker plants a nominee and uses it later" rather than "a nominee can act independently today". This is acceptable for v1 but should be closed in v1.1.

### L-2: LLM call payload logging

**Observation**: The `agent_sessions` table stores the full conversation, including the system prompt and the user's last query. For DPDPA compliance, this is fine (the data principal consented to `mentor_chat_memory` and the conversation is theirs). However, the platform team should be aware that any future "share this chat" feature would re-share the user's PII with a third party; this needs an explicit consent prompt.

### L-3: Audit log retention vs. data subject's right to erasure

**Observation**: The audit log is retained for 7 years, but a deleted user's audit log rows reference the user's `user_id`. After the hard-purge (M-1), the `user_id` will no longer resolve, so the audit rows are functionally anonymous (they don't PII-link to a real principal). This is documented in the privacy policy. No remediation required.

---

## 12. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Sole developer (Data Fiduciary representative) | project maintainer | 2026-07-05 | All Critical and High obligations satisfied; M-1 and M-2 are accepted at v1 with documented remediation; L-1, L-2, L-3 are tracked for v1.1. |

This audit is internal and is not a substitute for a third-party certification (SOC 2, ISO 27001). A third-party pen-test and a SOC 2 Type I audit are recommended pre-launch; see `docs/RUNBOOK.md` §6.
