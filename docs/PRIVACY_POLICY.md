# Privacy Policy

**Version**: 1.0.0
**Last updated**: 2026-07-05
**Effective**: 2026-07-05
**Jurisdiction**: Republic of India
**Primary legislation**: Digital Personal Data Protection Act, 2023 (DPDPA), read with the Information Technology Act, 2000 and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011.

> This document is the canonical, version-pinned Privacy Policy for Borderless Opportunities. The in-app copy at `/privacy` mirrors this text; this file is the source of truth for compliance audits.

---

## 1. Who we are

**Borderless Opportunities** (the "Platform") is operated by the sole developer named in the `LICENSE` file of this repository. We are a Data Fiduciary under DPDPA §2(i) for the personal data we process in the course of providing the Platform.

You can contact us at:

- **General privacy queries**: privacy@borderless-opps.in
- **Grievance Officer** (DPDPA §8(10)): grievance@borderless-opps.in
- **Data Protection Officer** (DPDPA §8(6)): dpo@borderless-opps.in

Postal address is available on request from the Grievance Officer.

## 2. Scope

This policy applies to:

1. The public web application at the Platform's production domain.
2. The Platform's API surface (used by the application and not by third parties).
3. The Platform's administrative interfaces (restricted to `platform_admin` users).

It does **not** apply to third-party websites or services we link to (e.g., partner universities' application portals). When you click "Apply" on an opportunity, the linked site is governed by its own privacy policy.

## 3. What we collect

We collect personal data only for the purposes stated in §4 and only the minimum necessary to fulfil those purposes (DPDPA §4).

| Category | Items | Source | Storage |
| -------- | ----- | ------ | ------- |
| Account | Phone number, full name, date of birth, role | Signup form | `users` table |
| Authentication | Phone-OTP session, hashed cookies | MSG91 / our auth layer | `auth.users` + httpOnly cookie |
| Profile (optional) | Education, GPA, graduation year, English-test scores, bio, budget (LPA), target countries, preferred intake | Onboarding wizard + `/me` | `profiles` table |
| Documents (only with consent) | Aadhaar / PAN / marksheet / degree / passport / driving-licence metadata + redacted preview | Digilocker Partner API (sandbox in dev) | `digilocker_documents` table |
| Tax identifiers (only with consent) | Jurisdiction (e.g. US), identifier type (e.g. SSN), last-4, encrypted value | User input on `/tax-ids/add` | `tax_identifiers` table (pgcrypto-encrypted) |
| Applications | Opportunity id, status, timestamps | User action on `/opportunities` | `applications` table |
| Agent memory | Key facts (preferences, goals, constraints) | Mentor chat | `agent_memory` table |
| Audit log | Every state change (login, profile edit, consent grant/withdraw, data export, data correction, etc.) | Server-side | `audit_log` table |
| Usage | IP address, user-agent, request metadata | HTTP layer | `audit_log.metadata` |
| Mentor chat transcripts | Full messages, citations, token usage, USD cost | Supervisor runtime | `agent_sessions` table |
| Grievances | Subject, body, category, contact email | User submission on `/settings/privacy` | `grievances` table |
| Nominees | Full name, relationship, contact details, permissions | User submission on `/settings/privacy` | `nominees` table |

We do **not** knowingly collect:

- Biometric data (DPDPA §3(36) treats some biometric data as sensitive; we do not capture fingerprints, face images, or iris scans).
- Religious or political belief.
- Genetic data.
- Financial account credentials (e.g., bank passwords, UPI PINs).

## 4. Why we collect it (purposes)

DPDPA requires that processing be for a specific, clear, and lawful purpose (DPDPA §4(1)). The Platform processes personal data for the following purposes; you must explicitly consent to each non-essential purpose at signup, and you can withdraw consent at any time from `/settings/privacy` (Withdraw consent tab).

| Purpose | Required? | What it enables |
| ------- | --------- | --------------- |
| `account_creation` | Yes (signup fails without it) | Account existence; phone-OTP login |
| `profile_storage` | Yes (onboarding fails without it) | Personalised opportunity recommendations |
| `mentor_chat_memory` | Yes (chat fails without it) | Cross-session memory of preferences and goals |
| `document_storage` | No (Digilocker fetch fails without it) | One-tap application to partner universities and employers |
| `marketing_emails` | No (opt-in) | Occasional newsletter about new opportunities |
| `analytics` | No (opt-in) | Anonymous usage analytics to improve the Platform |
| `third_party_sharing` | No (opt-in, per-action) | Share a specific profile/document with a named third party |

## 5. How we use it

We process personal data only for the purpose for which consent was obtained (DPDPA §4(2)). Internal use cases:

1. **Authentication**: verifying phone ownership at login (one-time password), issuing and validating session cookies.
2. **Recommendations**: matching the student's profile (country, budget, program type, English test) against the `opportunities` table using pgvector similarity.
3. **AI mentor**: assembling a context block from (a) the student's long-term memory, (b) the most relevant opportunities retrieved by semantic search, and (c) the active conversation thread.
4. **Document verification**: a sandbox Digilocker integration in development; the production integration is gated by your explicit per-document consent.
5. **Tax identifier storage**: per-jurisdiction validation (Luhn, mod-11, mod-23, mod-26, elfproef, structural rules), encryption at rest, last-4 display only.
6. **Compliance**: maintaining an audit log of every state change, honoring data-principal rights, responding to grievances within statutory SLAs.

## 6. How long we keep it

| Data | Retention |
| ---- | --------- |
| Account data | Until account deletion. |
| Profile data | Until account deletion. |
| Digilocker documents | Until you revoke the document or delete your account. |
| Tax identifiers | Until you delete the identifier or delete your account. |
| Agent memory | Until you delete the key, all keys, or your account. |
| Audit log | 7 years (consistent regulatory retention). |
| Grievances | 7 years (regulatory retention). |
| Deleted accounts | Soft-deleted for 30 days (you can sign in to cancel), then hard-purged. |

## 7. Who we share it with

We do **not** sell personal data. We share it only as follows:

1. **Sub-processors** under data-processing agreements covering DPDPA/GDPR/CCPA:
   - Supabase (Postgres + auth) — `ap-south-1` (Mumbai).
   - Vercel (hosting + edge) — `bom1` (Mumbai) for production.
   - MSG91 (OTP delivery, DLT-compliant) — India.
   - Google Gemini (LLM + embeddings) — Vertex AI `asia-south1` for production.
   - Resend (transactional email fallback) — global.
2. **Partner universities and employers** — only the slice of your profile and documents you explicitly authorise when you click "Apply" or "Share". You can revoke per-document and per-application from `/documents` and `/my-applications`.
3. **Government authorities** — only when compelled by a valid legal order under the Information Technology Act, 2000 or the Bharatiya Nagrik Suraksha Sanhita, 2023.

## 8. Cross-border transfers

Primary data resides in India (Supabase `ap-south-1`). LLM inference and embedding calls are made to Google Gemini; only the minimum prompt payload is sent, and no PII is included unless strictly required to answer the question. Gemini's data-processing addendum is available at <https://cloud.google.com/gemini/docs/terms/data-processing-addendum>.

For EU/EEA or California residents, the relevant cross-border framework is the EU Standard Contractual Clauses (for Gemini) and the Supabase DPA, both of which we have signed.

## 9. Security

We follow industry-standard security practices appropriate to the sensitivity of the data:

- **Transport**: TLS 1.2+; HSTS enabled; HTTP-only, SameSite=Lax session cookies.
- **Storage**: AES-256 at rest (Supabase-managed disk encryption).
- **Sensitive fields**: tax identifiers are encrypted with `pgcrypto`'s `pgp_sym_encrypt` using a per-transaction symmetric key set via `set_config(..., is_local := true)` inside `SECURITY DEFINER` SQL RPCs. The key never leaves the database.
- **Digilocker documents**: raw Aadhaar/PAN are never sent to the UI; only redacted previews are returned.
- **Authorization**: Row-Level Security (RLS) enabled and `FORCE`-enabled on every personal-data table. A user can only read/write their own rows; the `platform_admin` role has a narrowed policy.
- **Audit**: every state change writes to `audit_log` with IP, user-agent, and structured metadata.
- **Session management**: HMAC-signed JWTs with a 7-day TTL; roles are re-validated on every read.
- **Vulnerability reporting**: see `docs/THREAT-MODEL.md` for our threat model and the responsible-disclosure contact.

## 10. Your rights under DPDPA (and beyond)

| Right | How to exercise it | SLA |
| ----- | ------------------ | --- |
| Right to access (DPDPA §11) | `/settings/privacy` → Export data tab, or call `GET /api/dpdpa/export` | Same day, automated |
| Right to correction (DPDPA §12) | `/settings/privacy` → Correct data tab, or call `POST /api/dpdpa/correct` | Same day, automated |
| Right to erasure (DPDPA §12) | `/settings/privacy` → Delete account tab, or call `POST /api/dpdpa/delete` | 30-day grace period, then hard-purge |
| Right to withdraw consent (DPDPA §6(4)) | `/settings/privacy` → Withdraw consent tab, or call `POST /api/dpdpa/consent/withdraw` | Same day, automated |
| Right to grievance redressal (DPDPA §14) | `/settings/privacy` → File a grievance tab, or call `POST /api/dpdpa/grievance` | 7-day acknowledgement, 30-day resolution |
| Right to nominate (DPDPA §18) | `/settings/privacy` → Nominees tab, or call `POST /api/dpdpa/nominee` | Same day, automated |

For any right that you cannot exercise online, email `privacy@borderless-opps.in` from the address linked to your account.

## 11. Children

The Platform is intended for users aged **16 and above**. We do not knowingly collect data from children under 16. If you are a parent or guardian and believe your child has signed up, contact us at `privacy@borderless-opps.in` and we will delete the account within 7 days (DPDPA §9).

## 12. Automated decision-making

The Platform uses AI to surface personalised opportunity recommendations. These recommendations do not have legal or similarly significant effects on you (DPDPA §2(1)(d) does not require explicit consent for non-decisional recommendations). The mentor's answers are advisory; you should verify any critical fact (deadlines, fees, eligibility, visa requirements) with the issuing institution before relying on it.

## 13. Breach notification

In the event of a personal-data breach (DPDPA §8(6)), we will notify the Data Protection Board of India and affected data principals within 72 hours of becoming aware of the breach, as required by the rules notified under DPDPA.

## 14. Changes to this policy

Material changes to this policy will be notified in-app at least 14 days before they take effect. Non-material changes (typos, clarifications) will be reflected in the version number without notification. The current version is **1.0.0**.

## 15. Contact

- **Grievance Officer**: grievance@borderless-opps.in
- **Data Protection Officer**: dpo@borderless-opps.in
- **General privacy queries**: privacy@borderless-opps.in

This document is not legal advice. For legally binding representations, please consult a qualified advocate.
