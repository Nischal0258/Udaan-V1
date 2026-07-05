# Database — Supabase + Postgres + pgvector

This directory contains everything related to the database layer.

## Structure

```
supabase/
├── config.toml              # Supabase CLI local-dev config
├── migrations/              # Versioned SQL migrations (apply in filename order)
│   ├── 20260702000001_init_enums_and_extensions.sql
│   ├── 20260702000002_init_users_and_profiles.sql
│   ├── 20260702000003_init_universities_and_partnerships.sql
│   ├── 20260702000004_init_opportunities.sql
│   ├── 20260702000005_init_applications.sql
│   ├── 20260702000006_init_agent_sessions.sql
│   ├── 20260702000007_init_audit_and_consent.sql
│   ├── 20260702000008_init_digilocker_and_tax.sql
│   ├── 20260702000009_init_rls_policies.sql
│   ├── 20260702000010_seed_data.sql
│   ├── 20260702000011_dev_force_rls.sql
│   ├── 20260702000012_expand_seed.sql
│   └── 20260702000013_init_deletion_queue.sql
└── README.md
```

## Three ways to run the database

### Option 1 — Supabase cloud (recommended for development)

1. Create a free project at https://supabase.com (select **Mumbai (ap-south-1)** region).
2. In the Supabase dashboard SQL editor, run each migration file in filename order.
3. Copy the project URL, anon key, and service-role key into `.env.local`.

### Option 2 — Local Supabase stack (requires Docker + Supabase CLI)

```bash
npx supabase start                 # starts local Postgres + Auth + Storage + Studio
npx supabase db reset              # applies all migrations from scratch
```

Then visit http://localhost:54323 for the Supabase Studio.

### Option 3 — Plain Postgres (requires Docker only)

```bash
docker compose up -d               # starts pgvector/pgvector:pg16
npm run db:reset                   # applies all migrations and seeds data
```

Connection string: `postgresql://postgres:postgres@localhost:54322/borderless`

## Validation

```bash
npm run db:validate                # parses every migration and reports syntax issues
npm run db:test-rls                # requires a running DB; verifies RLS denies cross-user reads
```

## Schema overview

| Table | Purpose | RLS |
|---|---|---|
| `users` | App-side user metadata, 1:1 with `auth.users` | Own + admin |
| `profiles` | Student profile fields | Own + admin |
| `universities` | Foreign universities | Public (active) + admin |
| `partnerships` | University partnerships | Public (active) + admin |
| `opportunities` | Study/work/professional/scholarship listings | Public (published) + admin |
| `applications` | Student applications | Own + admin |
| `agent_sessions` | Multi-agent conversation state | Own + admin |
| `audit_log` | DPDPA-required audit trail | Admin only (append-only) |
| `consent_records` | Granular consent with withdrawal | Own + admin |
| `digilocker_documents` | Verified documents with user consent | Own + admin |
| `tax_identifiers` | Encrypted international tax IDs | Own + admin |
| `tax_id_registry` | Supported country + ID type combos | Public (active) + admin |
| `account_deletion_queue` | DPDPA right-to-erasure queue (30-day grace) | Own + admin |

## Key design notes

- **Embeddings**: stored as `extensions.vector(768)` (Google `text-embedding-004`).
- **Tax identifier encryption**: uses pgcrypto with a server-side symmetric key set via `SET LOCAL app.tax_id_encryption_key = '<key>'` at the start of each request. The key is read from `process.env.TAX_ID_ENCRYPTION_KEY` (declared in `.env.example`).
- **Audit log is append-only** — triggers block UPDATE and DELETE.
- **Consent records are append-only** — withdrawal creates a new row with `granted = false` referencing the original via `parent_id`.
- **Account deletion**: `is_deleted` + `deleted_at` on `users` (added in migration 13) block sign-in immediately; the queue row holds a 30-day scheduled purge date. The `cancelDeletion()` flow re-activates the user.
- **RLS helper functions** (`is_platform_admin`, `is_university_admin_of`) are `SECURITY DEFINER` to avoid recursive RLS evaluation.
- **FORCE ROW LEVEL SECURITY** is enabled on the user-data tables by migration 11 so the RLS integration test can actually exercise policy denial even when the test connection has table-owner privileges.
