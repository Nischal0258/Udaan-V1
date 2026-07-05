-- Stub for plain Postgres (not Supabase). Creates a minimal auth schema
-- so the migrations in supabase/migrations/ can apply on a vanilla
-- pgvector/pgvector Docker image.
--
-- This is for LOCAL TEST ONLY. Production uses Supabase, which has the
-- real auth schema.
--
-- Usage:
--   docker compose exec -T db psql -U postgres -d borderless -f /tmp/init-plain-pg.sql
--   Then run:  npm run db:reset

CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE IF NOT EXISTS auth.users (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone               text UNIQUE,
  phone_confirmed_at  timestamptz,
  email               text,
  email_confirmed_at  timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

-- Stub the auth.uid() function (returns NULL when no JWT is set).
-- In real Supabase, this reads the current JWT and returns the user id.
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$ LANGUAGE sql STABLE;

-- A helper for tests: SET LOCAL request.jwt.claim.sub = '<uuid>' to simulate a user.
