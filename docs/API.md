# API Reference

**Version**: 1.0.0
**Base URL**: `https://<production-domain>/api`
**Date**: 2026-07-05

> This document is the canonical reference for every HTTP endpoint in the Platform. It is generated manually from the route handlers in `src/app/api/` and is re-verified at every major release.

---

## Conventions

### Authentication

- All non-public endpoints require a valid `bo_session` cookie.
- The cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production.
- The session JWT body is `{ userId, role, exp }` signed with HS256.
- Roles are re-read from the database on every request, so a privilege revocation takes effect immediately.

### Request body

- All `POST` / `PATCH` / `PUT` endpoints accept `application/json`.
- All bodies are validated with Zod; the schema is named in the "Schema" column.

### Response body

- All responses are `application/json`.
- Errors are returned as `{ error: "code", details?: "human readable", ... }`.

### Status codes

| Code | Meaning |
| ---- | ------- |
| 200 | OK |
| 201 | Created |
| 204 | No content |
| 400 | Validation error (`error: "invalid_request"`) |
| 401 | Missing or invalid session cookie (`error: "unauthorized"`) |
| 403 | Role or RLS denial (`error: "forbidden"`) |
| 404 | Not found (`error: "not_found"`) |
| 409 | Conflict (`error: "conflict"`) |
| 422 | Business rule violation (e.g., soft-deleted user) |
| 429 | Rate-limited (currently only `/api/auth/request-otp` enforces a 30s cooldown) |
| 500 | Unexpected server error (`error: "internal_error"`) |
| 502 | Upstream service failure (e.g., MSG91 down) |

### Audit log

Every state-changing endpoint writes one row to `audit_log` with the calling user's `userId`, the `action` (see the catalogue in `docs/DPDPA-AUDIT.md` §6.3), the resource id, the IP, and the user-agent.

### Rate limits

| Endpoint | Limit |
| -------- | ----- |
| `POST /api/auth/request-otp` | 1 per 30 seconds per phone |
| `POST /api/auth/verify-otp` | 5 per phone per 10 minutes |
| `POST /api/agent` (SSE) | $0.10 / session cost cap (env: `AGENT_COST_CAP_USD`) |
| `POST /api/digilocker/fetch` | 20 per user per hour |

All other endpoints are limited by Vercel's default per-region concurrency and by the Postgres connection pool.

---

## 1. Auth — `src/app/api/auth/`

### `POST /api/auth/request-otp`

Send a 6-digit OTP to a phone number. Dev fallback: OTP is printed to the server console when `MSG91_AUTH_KEY` is unset.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/auth/request-otp` | public | `phoneOtpRequestSchema` |

Request body:

```json
{ "phone": "+919876543210" }
```

Response 200:

```json
{ "ok": true, "phone": "+919876543210", "ttlSeconds": 600 }
```

Response 429 (cooldown): `{ "error": "rate_limited", "retryAfter": 28 }`

### `POST /api/auth/verify-otp`

Verify the OTP and issue a short-lived `otpToken` (10-min TTL).

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/auth/verify-otp` | public | `phoneOtpVerifySchema` |

Request body:

```json
{ "phone": "+919876543210", "code": "123456" }
```

Response 200:

```json
{ "otpToken": "<jwt>" }
```

Response 401: `{ "error": "invalid_otp" }` or `{ "error": "otp_expired" }`

### `POST /api/auth/signup`

Complete signup with a valid `otpToken`. Creates the user, the profile, and the consent batch.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/auth/signup` | `otpToken` (header) | `signupRequestSchema` |

Request body:

```json
{
  "otpToken": "<jwt>",
  "fullName": "Aarav Sharma",
  "dateOfBirth": "2004-08-12",
  "consents": [
    { "purpose": "account_creation", "granted": true, "policyVersion": "1.0.0" },
    { "purpose": "profile_storage", "granted": true, "policyVersion": "1.0.0" },
    { "purpose": "mentor_chat_memory", "granted": true, "policyVersion": "1.0.0" },
    { "purpose": "document_storage", "granted": false, "policyVersion": "1.0.0" }
  ]
}
```

Response 201:

```json
{ "userId": "<uuid>", "redirectTo": "/onboarding" }
```

The `bo_session` cookie is set in the response. Subsequent requests are authenticated.

Response 422: `{ "error": "required_consent_missing" }`

### `POST /api/auth/logout`

Clear the session cookie. Idempotent.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/auth/logout` | none | none |

Response 200: `{ "ok": true }`

### `GET /api/auth/me`

Return the current user record.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/auth/me` | session | n/a |

Response 200:

```json
{ "id": "<uuid>", "phone": "+91...", "fullName": "...", "role": "student", "isMinor": false }
```

### `POST /api/auth/delete-account`

Soft-delete the user account and queue a 30-day hard-purge.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/auth/delete-account` | session | `deleteAccountInputSchema` |

Request body:

```json
{ "reason": "no_longer_needed", "note": "Found a job" }
```

Response 200: `{ "ok": true, "scheduledFor": "2026-08-04T12:00:00.000Z" }`

### `POST /api/auth/cancel-deletion`

Cancel a pending soft-deletion by signing in again.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/auth/cancel-deletion` | session | n/a |

Response 200: `{ "ok": true }`

---

## 2. Profile — `src/app/api/profile/`

### `GET /api/profile`

Return the current user's profile.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/profile` | session | n/a |

Response 200: `Profile` object.

### `PUT /api/profile`

Update the current user's profile (incremental edit).

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| PUT | `/api/profile` | session | `profileUpdateSchema` |

Request body: partial `Profile` object.

Response 200: updated `Profile` object.

### `POST /api/profile/onboarding`

Complete the onboarding wizard. Writes a `profile_storage` consent and flips `onboarding_completed` to true.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/profile/onboarding` | session | `onboardingRequestSchema` |

Request body: full `Profile` object with `englishTest`, `targetCountries`, etc.

Response 200: updated `Profile` object.

### `GET /api/profile/consents`

Return the current user's live consent rows (one per purpose), as projected by the `current_consents` view.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/profile/consents` | session | n/a |

Response 200:

```json
{
  "consents": [
    { "id": "...", "user_id": "...", "purpose": "account_creation", "granted": true, "policy_version": "1.0.0", "updated_at": "2026-07-05T12:00:00.000Z" }
  ]
}
```

---

## 3. Dashboard — `src/app/api/dashboard/`

### `GET /api/dashboard`

Return the aggregated dashboard payload: profile + application status counts + 5 most recent applications + document count + 3 suggestions.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/dashboard` | session | n/a |

Response 200: `DashboardPayload` object. See `src/lib/dashboard.ts` for the exact shape.

---

## 4. Applications — `src/app/api/applications/`

### `GET /api/applications`

List the current user's applications. Supports `?status=saved|applied|in_review|offer|rejected|withdrawn`.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/applications` | session | n/a |

Response 200: `{ applications: Application[] }`

### `POST /api/applications`

Create a new application.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/applications` | session | `applicationCreateSchema` |

Request body:

```json
{ "opportunityId": "<uuid>", "status": "saved" }
```

Response 201: `Application` object.

### `PATCH /api/applications/[id]`

Update an application's status.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| PATCH | `/api/applications/[id]` | session | `applicationUpdateSchema` |

Request body:

```json
{ "status": "applied" }
```

Response 200: updated `Application` object.

---

## 5. Opportunities — `src/app/api/opportunities/`

### `GET /api/opportunities`

Search opportunities. Supports `?query=`, `?country=`, `?type=study|work|professional|scholarship`, `?maxBudgetLpa=`, `?deadlineBefore=`, `?limit=20`, `?offset=0`.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/opportunities` | public | n/a |

Response 200: `{ opportunities: Opportunity[], total: number }`

### `GET /api/opportunities/[id]`

Get a single opportunity.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/opportunities/[id]` | public | n/a |

Response 200: `Opportunity` object.

---

## 6. Universities — `src/app/api/universities/`

### `GET /api/universities`

List active partner universities. Supports `?query=`, `?country=`.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/universities` | public | n/a |

Response 200: `{ universities: University[] }`

### `GET /api/universities/[slug]`

Get a single university by slug.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/universities/[slug]` | public | n/a |

Response 200: `University` object.

### `GET /api/universities/[slug]/partnerships`

List the partnerships for a university.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/universities/[slug]/partnerships` | public | n/a |

Response 200: `{ partnerships: Partnership[] }`

---

## 7. Digilocker — `src/app/api/digilocker/`

### `GET /api/digilocker/documents`

List the current user's Digilocker documents (metadata + redacted preview only; raw Aadhaar/PAN is never returned).

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/digilocker/documents` | session | n/a |

Response 200: `{ documents: DigilockerDocument[] }`

### `POST /api/digilocker/fetch`

Fetch a document from Digilocker. Requires a `document_storage` consent row.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/digilocker/fetch` | session | `digilockerFetchSchema` |

Request body:

```json
{ "docUri": "in.gov.digilocker:abc123", "docType": "aadhaar", "consentId": "<uuid>" }
```

Response 200: `DigilockerDocument` (redacted).

### `DELETE /api/digilocker/documents/[id]`

Revoke a Digilocker document. NULLs `document_data`; retains the consent + writes a `consent_withdrawn` row.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| DELETE | `/api/digilocker/documents/[id]` | session | n/a |

Response 204: no content.

---

## 8. Tax identifiers — `src/app/api/tax-ids/`

### `GET /api/tax-ids/registry`

Return the per-jurisdiction registry (country, identifier types, regex, checksum, example masked).

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/tax-ids/registry` | session | n/a |

Response 200: `{ entries: TaxIdRegistryEntry[] }`

### `GET /api/tax-ids`

List the current user's tax identifiers (jurisdiction, type, last4 only; encrypted value never returned).

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/tax-ids` | session | n/a |

Response 200: `{ identifiers: TaxIdentifier[] }`

### `POST /api/tax-ids`

Add a tax identifier. Validates per-jurisdiction, then encrypts via pgcrypto.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/tax-ids` | session | `taxIdAddSchema` |

Request body:

```json
{ "jurisdiction": "US", "identifierType": "SSN", "value": "123-45-6789" }
```

Response 201: `TaxIdentifier` (last4 only).

### `DELETE /api/tax-ids/[id]`

Delete a tax identifier. Writes a `tax_id_deleted` audit row.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| DELETE | `/api/tax-ids/[id]` | session | n/a |

Response 204: no content.

### `GET /api/admin/tax-ids/[id]` (admin)

Admin-only: get the decrypted value of a tax identifier. Writes a `tax_id_admin_decrypted` audit row.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/admin/tax-ids/[id]` | `platform_admin` | n/a |

Response 200: `{ value: "..." }`

---

## 9. Multi-agent — `src/app/api/agent/`

### `POST /api/agent`

Stream a multi-agent turn. Returns `text/event-stream` of `SupervisorEvent` records.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/agent` | session | `agentRequestSchema` |

Request body:

```json
{ "message": "Which US universities offer data science MS for 12 LPA budget?", "threadId": "<uuid>" }
```

Response 200 (SSE):

```
event: started
data: {"sessionId":"...","threadId":"..."}

event: classified
data: {"intent":"opportunity_research","subAgent":"researcher"}

event: rag
data: {"hits":[{"id":"...","title":"...","score":0.84}]}

event: message
data: {"delta":"Here are three "}

event: message
data: {"delta":"US universities..."}

event: tool
data: {"name":"search_opportunities","input":{...},"output":{...}}

event: done
data: {"costUsd":0.0009,"tokensIn":1200,"tokensOut":300}
```

Errors are emitted as `event: error` with `{ "code": "...", "message": "..." }`.

If the cost cap is exceeded, the response ends with `event: budget_exceeded`.

---

## 10. DPDPA rights — `src/app/api/dpdpa/`

All six endpoints require a session cookie. They are also reachable from the in-app `/settings/privacy` page.

### `GET /api/dpdpa/export`

Download a JSON dump of every row we hold about the principal.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/dpdpa/export` | session | n/a |

Response 200: `Content-Disposition: attachment; filename="dpdpa-export-YYYY-MM-DD.json"`.

Response body shape: `{ generatedAt, user, profile, consents, applications, digilockerDocuments, taxIdentifiers, agentMemory, grievances, nominees, auditLog, deletionQueue }`.

### `POST /api/dpdpa/correct`

Apply one or more corrections to the principal's profile. Restricted to the allow-list in `correctionFieldSchema` (full_name, date_of_birth, education, graduation_year, gpa, target_countries, preferred_intake, english_test, budget_lpa, bio).

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/dpdpa/correct` | session | `correctionRequestSchema` |

Request body:

```json
{
  "corrections": [
    { "field": "full_name", "value": "Aarav S." },
    { "field": "gpa", "value": 3.9 }
  ],
  "policyVersion": "1.0.0"
}
```

Response 200: `{ ok: true, applied: 2, auditId: "..." }`

### `POST /api/dpdpa/delete`

Queue a hard-purge. Equivalent to `POST /api/auth/delete-account`; exposed separately so the in-app Privacy page has one endpoint per right.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/dpdpa/delete` | session | `deletionRequestSchema` |

Request body:

```json
{ "acknowledgedGracePeriod": true, "reason": "no_longer_needed", "note": "..." }
```

Response 200: `{ ok: true, scheduledFor: "..." }`

### `POST /api/dpdpa/consent/withdraw`

Withdraw consent for one or more purposes. Use `"all"` to withdraw every purpose.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/dpdpa/consent/withdraw` | session | `consentWithdrawSchema` |

Request body:

```json
{ "purposes": ["marketing_emails", "analytics"], "policyVersion": "1.0.0" }
```

Response 200: `{ ok: true, withdrawn: 2, auditId: "..." }`

### `POST /api/dpdpa/grievance` and `GET /api/dpdpa/grievance`

File a grievance. The principal can also list their own grievances.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| POST | `/api/dpdpa/grievance` | session | `grievanceCreateSchema` |
| GET | `/api/dpdpa/grievance` | session | n/a |

Request body:

```json
{ "subject": "Cannot see my data export", "body": "When I click Export, I get an empty file...", "category": "data_access", "contactEmail": "aarav@example.in" }
```

Response 201: `Grievance` object.

Response 200 (GET): `{ grievances: Grievance[] }`.

### `GET/POST/PATCH/DELETE /api/dpdpa/nominee`

CRUD the principal's nominees.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/dpdpa/nominee` | session | n/a |
| POST | `/api/dpdpa/nominee` | session | `nomineeCreateSchema` |
| PATCH | `/api/dpdpa/nominee?id=...` | session | `nomineeUpdateSchema` |
| DELETE | `/api/dpdpa/nominee?id=...` | session | n/a |

Request body (POST):

```json
{ "fullName": "Priya Sharma", "relationship": "parent", "email": "priya@example.in", "phone": "+919876543211", "permissions": ["data_export", "data_correction", "account_deletion"] }
```

Response 201: `Nominee` object.

---

## 11. Admin — `src/app/api/admin/`

### `GET /api/admin/audit-log`

List audit log rows with optional filters.

| Method | Path | Auth | Schema |
| ------ | ---- | ---- | ------ |
| GET | `/api/admin/audit-log` | `platform_admin` | n/a |

Query parameters:

- `userId` (uuid) — filter by user
- `action` (string) — filter by action code
- `resourceType` (string) — filter by resource type
- `from` (ISO date) — inclusive lower bound on `created_at`
- `to` (ISO date) — inclusive upper bound on `created_at`
- `limit` (1-200, default 50)
- `offset` (default 0)

Response 200: `{ rows: AuditLogRow[], total: number }`.

The in-app viewer at `/admin/audit-log` wraps this endpoint and renders the rows in a table with filter controls and pagination.

---

## 12. SSE format (`text/event-stream`)

The `/api/agent` endpoint returns Server-Sent Events. The wire format is:

```
event: <event-name>
data: <json-payload>

(blank line)
```

Recognised event names: `started`, `classified`, `rag`, `message`, `tool`, `budget_exceeded`, `error`, `done`.

The browser's `EventSource` API is used on the client. The server buffers events in memory and flushes after each write; the client renders deltas as they arrive. The connection is closed by the server when the turn completes or the cost cap is exceeded.

The MIME type is `text/event-stream`; the response sets `Cache-Control: no-cache, no-transform` and `Connection: keep-alive`. The client also falls back to a chunked plain-text stream for proxies that strip `text/event-stream`.

---

## 13. OpenAPI stub

A machine-readable OpenAPI 3.1 description is on the roadmap for v1.1. In the meantime, the Zod schemas in `src/lib/schemas/*.ts` are the source of truth. To extract a schema at build time:

```bash
npx tsx scripts/extract-zod-schemas.ts > openapi.json
```

The script is not yet committed; until then, the schemas are the canonical reference and the human-readable shape above is the summary.
