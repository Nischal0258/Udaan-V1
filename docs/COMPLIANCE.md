# Compliance

**Version**: 1.0.0
**Date**: 2026-07-05
**Scope**: Borderless Opportunities v1 (web)
**Primary legislation**: Digital Personal Data Protection Act, 2023 (DPDPA), IT Act 2000, IT Rules 2011.

> This document describes the compliance posture of the Platform. It is a high-level map; the detailed audit is in `docs/DPDPA-AUDIT.md`. It is intended for regulators, prospects, and the platform's DPO.

---

## 1. Regulatory framework

| Regulation | Applies because | Implementation |
| ---------- | --------------- | -------------- |
| DPDPA 2023 | We process the personal data of Indian data principals | Six data-principal rights endpoints (`/api/dpdpa/*`); consent capture (`consent_records`); RLS on every personal-data table; audit log; grievance redressal |
| IT Act 2000 | We provide a digital service in India | Privacy policy; Aadhaar & PAN handled exclusively via Digilocker (we never store raw Aadhaar/PAN) |
| IT Rules 2011 (SPDI) | We process sensitive personal data (Aadhaar, PAN, tax IDs) | Digilocker-mediated fetch; pgcrypto-encrypted tax IDs; per-purpose consent |
| GDPR (Art 6, 17, 20) | We may process the data of EU residents who sign up while in the EU | Same data-principal rights (export, erasure, correction) are honored; LLM data is processed under the Google Gemini DPA; Supabase DPA is signed |
| CCPA / CPRA | We may process the data of California residents | Same export + erasure + correction rights; "Do Not Sell or Share" is implemented by default (we don't sell) |
| Sarbanes-Oxley §404 (audit) | Not applicable (we are not a public company) | n/a |
| PCI-DSS | We do not store card data | We do not capture card data at v1; the platform is free |

---

## 2. Data Fiduciary obligations (DPDPA §8)

### 2.1 Accuracy (DPDPA §8(1))

- We collect only the minimum data necessary to provide the service.
- We do not profile users for any automated decision that has legal effects (DPDPA §2(1)(d)).
- We do not collect biometric data.

### 2.2 Security (DPDPA §8(2))

- TLS 1.2+ in transit; AES-256 at rest.
- pgcrypto encryption for tax identifiers, with the symmetric key set per-transaction via `set_config` (the key never leaves the database).
- Row-Level Security on every personal-data table; `FORCE`d so even the table owner cannot bypass it.
- HMAC-signed session JWTs with role re-validation on every read.
- Append-only audit log with a `BEFORE UPDATE`/`BEFORE DELETE` trigger.
- HTTP-only, SameSite=Lax session cookies.
- See `docs/THREAT-MODEL.md` for the full threat model.

### 2.3 Breach notification (DPDPA §8(6))

- We notify the Data Protection Board of India and affected principals within 72 hours of becoming aware of a breach.
- The runbook is `docs/RUNBOOK.md` §6 (Incident response).
- We volunteer to appoint a DPO as a best practice, even though the Significant Data Fiduciary rules are not yet notified (see `docs/DPDPA-AUDIT.md` §3).

### 2.4 Grievance redressal (DPDPA §8(10))

- The principal can file a grievance at `/settings/privacy` (File a grievance tab) or `POST /api/dpdpa/grievance`.
- The Grievance Officer is named in `docs/PRIVACY_POLICY.md` §1.
- The SLA is 7 days for acknowledgement, 30 days for resolution.

### 2.5 Right to nominate (DPDPA §18)

- The principal can nominate a family member or trusted person to exercise their rights in case of death or incapacity.
- The endpoint is `POST /api/dpdpa/nominee` and the UI is the Nominees tab on `/settings/privacy`.
- Verification (email/OTP) is a v1.1 deliverable; the column is in place.

---

## 3. Data Principal obligations (DPDPA §6, §11–§14, §18)

| Right | Endpoint | UI |
| ----- | -------- | -- |
| Consent (per-purpose, opt-in for non-essential) | `POST /api/auth/signup` (records the batch) | Signup form |
| Withdraw consent | `POST /api/dpdpa/consent/withdraw` | Withdraw consent tab |
| Access (data export) | `GET /api/dpdpa/export` | Export data tab |
| Correction | `POST /api/dpdpa/correct` | Correct data tab |
| Erasure | `POST /api/dpdpa/delete` | Delete account tab |
| Grievance | `POST /api/dpdpa/grievance` | File a grievance tab |
| Nomination | `POST /api/dpdpa/nominee` | Nominees tab |
| Off-the-record deletion of long-term memory | `DELETE /api/agent-memory?key=...` (or batch via UI) | Mentor → "Forget this" |

All rights are honored at no cost to the principal, with no requirement to log in via a method other than the standard OTP flow.

---

## 4. Data inventory (DPDPA §4(1) "specific and clear purpose")

| Purpose | Required? | Source | Storage | Retention |
| ------- | --------- | ------ | ------- | --------- |
| `account_creation` | Yes | Signup | `users` | Until account deletion |
| `profile_storage` | Yes | Onboarding | `profiles` | Until account deletion |
| `mentor_chat_memory` | Yes | Mentor chat | `agent_sessions` + `agent_memory` | Until principal requests deletion or account deletion |
| `document_storage` | No | Digilocker | `digilocker_documents` | Until principal revokes or account deletion |
| `marketing_emails` | No | Signup (opt-in) | `consent_records` only (no email-list table) | Until withdrawn |
| `analytics` | No | Signup (opt-in) | `audit_log` (anonymised) | Until withdrawn |
| `third_party_sharing` | No | Per-action (opt-in) | `applications` | Until withdrawn |

---

## 5. Sub-processors

| Sub-processor | Role | Location | DPA |
| ------------- | ---- | -------- | --- |
| Supabase (Postgres + auth) | Primary data store | `ap-south-1` Mumbai | Available at <https://supabase.com/legal/dpa> |
| Vercel | Hosting + edge | `bom1` Mumbai | Available at <https://vercel.com/legal/dpa> |
| Google (Vertex AI) | LLM + embeddings | `asia-south1` Mumbai (production) | Available at <https://cloud.google.com/gemini/docs/terms/data-processing-addendum> |
| MSG91 | OTP delivery | India | DLT-compliant; DLT template ID in the Platform's MSG91 dashboard |
| Resend (optional) | Transactional email fallback | Global | Available at <https://resend.com/legal/dpa> |

We notify the principal at least 14 days before adding a new sub-processor, via the in-app "Important changes" banner.

---

## 6. Cross-border transfer (DPDPA §16)

The Platform is India-resident by design. Data at rest is in Supabase `ap-south-1`. The LLM call (Google Gemini) is made to Vertex AI `asia-south1` for production, keeping the LLM call inside India. The `text-embedding-004` embedder is also in `asia-south1`.

The exception: the `tax_id_registry` table contains the static rules (regex, checksum) and is read-only. It is mirrored in the Platform for speed and is also kept in India.

For EU/EEA or California residents, the relevant cross-border framework is the EU Standard Contractual Clauses (signed with Google) and the Supabase DPA (signed with Supabase).

---

## 7. Security controls — full list

| Control | Where |
| ------- | ----- |
| TLS 1.2+ | Vercel + Supabase (managed) |
| HSTS | Vercel default |
| Cookie security (HttpOnly, Secure, SameSite=Lax) | `src/lib/auth.ts` |
| HMAC-signed session JWTs (HS256) | `src/lib/auth.ts` |
| 7-day session TTL, role re-read on every request | `src/lib/auth.ts` + `(authenticated)/layout.tsx` |
| Per-transaction tax-ID encryption key | `add_tax_id` / `delete_tax_id` / `admin_decrypt_tax_id` SQL RPCs in `supabase/migrations/20260702000008_*.sql` |
| RLS enabled + FORCEd on every personal-data table | All 15 personal-data tables; `tests/integration/rls.test.ts` |
| Append-only audit log | `supabase/migrations/20260702000007_*.sql` |
| Per-action consent | `src/lib/consent.ts` + `src/lib/dpdpa.ts` |
| Cost cap on LLM | `src/lib/agents/cost-tracker.ts` ($0.10 default) |
| Input validation with Zod | `src/lib/schemas/*.ts` |
| CSRF | SameSite=Lax cookies + double-submit token (planned for v1.1) |
| CSP | Default-src 'self' in production (Vercel default) |
| Subresource Integrity | Required for any third-party script (none at v1) |
| Dependency scanning | GitHub Dependabot enabled in `.github/dependabot.yml` |
| Vulnerability scanning | Trivy + Snyk (planned for v1.1) |
| Penetration testing | Planned pre-launch (see `docs/RUNBOOK.md` §6) |

---

## 8. Children's data (DPDPA §9)

The Platform is intended for users aged **16 and above**. We do not knowingly collect data from children under 16. The `users.is_minor` column (migration 2) is a generated column that flags users under 18; if we discover a child has signed up, the account is deleted within 7 days.

---

## 9. Breach response (DPDPA §8(6))

The full runbook is `docs/RUNBOOK.md` §6. The summary:

1. **Detect**: Sentry alert, Supabase alert, or manual report.
2. **Contain**: revoke the affected sessions, rotate the affected keys, take the affected endpoint offline if necessary.
3. **Assess**: classify the breach (DPDPA tier) and the affected principal count.
4. **Notify**: notify the Data Protection Board of India and affected principals within 72 hours.
5. **Post-mortem**: write a public post-mortem within 30 days.

---

## 10. Records of processing (DPDPA §8(5))

The Platform maintains:

- An audit log of every state change (the `audit_log` table, retained for 7 years).
- A consent log (the `consent_records` table, append-only).
- A grievance log (the `grievances` table, retained for 7 years).
- An account-deletion queue (the `account_deletion_queue` table).

---

## 11. Automated decision-making (DPDPA §2(1)(d))

The AI mentor does not make automated decisions with legal or similarly significant effects. It surfaces personalised recommendations; the final decision is always the principal's. The privacy policy reflects this in §12.

---

## 12. Data Protection Officer

The DPO contact is published in `docs/PRIVACY_POLICY.md` §1. The DPO's responsibilities include:

- Monitoring compliance with the DPDPA and other applicable law.
- Advising on DPIAs (currently not required at v1; see `docs/DPDPA-AUDIT.md` §3).
- Acting as the point of contact for the Data Protection Board of India and data principals.
- Maintaining the `docs/DPDPA-AUDIT.md` document.

---

## 13. Continuous compliance

- Every state-changing endpoint is covered by a unit test (the test count is in `docs/RUNBOOK.md` §7).
- Every API route is documented in `docs/API.md`.
- The RLS isolation test (`tests/integration/rls.test.ts`) is run on every CI build.
- A cross-file schema validator (`scripts/validate-schema.ts`) checks that the TypeScript types in `src/lib/db.types.ts` match the SQL DDL in `supabase/migrations/`.
- A weekly cron (planned for v1.1) audits the `audit_log` for anomalous patterns (e.g., a spike in failed logins from a single IP).

---

## 14. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Sole developer (Data Fiduciary representative) | project maintainer | 2026-07-05 | All Critical and High obligations satisfied; M-1 and M-2 are accepted at v1 with documented remediation; L-1, L-2, L-3 are tracked for v1.1. |

This document is internal and is not a substitute for legal advice. For legally binding representations, please consult a qualified advocate.
