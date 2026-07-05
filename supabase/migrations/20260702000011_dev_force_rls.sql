-- Migration: 20260702000011_dev_force_rls.sql
-- Purpose: For dev / test environments, force RLS even on the table owner.
--          This is what makes the integration test in tests/integration/rls.test.ts
--          able to assert "B cannot read A's profile" when the test connection
--          runs as a non-superuser role.
--
--          In Supabase production, the `authenticator` role is non-superuser,
--          so FORCE RLS is already effective there. Adding FORCE here is a
--          no-op for production but unlocks RLS coverage for local PG
--          development and CI.
--
-- Idempotent: each ALTER is guarded with an EXISTS check on pg_class.

-- =====================================================================
-- Enable FORCE ROW LEVEL SECURITY on the user-data tables
-- =====================================================================

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'users',
    'profiles',
    'applications',
    'agent_sessions',
    'consent_records',
    'digilocker_documents',
    'tax_identifiers'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = t AND c.relkind = 'r'
    ) AND NOT EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = t AND c.relforcerowsecurity = true
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
      RAISE NOTICE 'FORCE RLS enabled on public.%', t;
    END IF;
  END LOOP;
END $$;
