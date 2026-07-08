-- Migration: 20260702000001_init_enums_and_extensions.sql
-- Purpose: Enable required extensions and create all enum types.
-- Target: Supabase Postgres (ap-south-1 Mumbai). Also runs on plain Postgres
--         if the auth schema and pgcrypto extension are present.

-- =====================================================================
-- Extensions
-- =====================================================================

-- vector type for semantic search (opportunity embeddings)
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

-- cryptographic functions (used for tax identifier encryption)
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- case-insensitive text (used for email-like fields if added later)
CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA extensions;

-- trigram search (for fuzzy text search)
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- =====================================================================
-- Grant schema permissions (required after dropping public schema!)
-- =====================================================================

-- Grant usage on public schema to Supabase roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Grant default privileges so new tables get the right permissions automatically
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;

-- Grant explicit privileges on existing objects in public schema
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

-- =====================================================================
-- Enum types
-- =====================================================================

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('student', 'university_admin', 'platform_admin');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE intended_program_type AS ENUM (
    'undergraduate', 'masters', 'mba', 'phd', 'professional', 'scholarship', 'internship', 'other'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE partnership_type AS ENUM ('academic', 'scholarship', 'research', 'exchange');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE partnership_status AS ENUM ('active', 'paused', 'terminated');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE university_status AS ENUM ('prospect', 'active', 'paused', 'terminated');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE opportunity_type AS ENUM ('study', 'work', 'professional', 'scholarship');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE opportunity_status AS ENUM ('draft', 'published', 'closed');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE application_status AS ENUM (
    'saved', 'applied', 'in_review', 'interview', 'offer', 'rejected', 'withdrawn'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE session_status AS ENUM ('active', 'completed', 'failed', 'abandoned');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE consent_purpose AS ENUM (
    'account_creation', 'profile_storage', 'mentor_chat_memory',
    'document_storage', 'marketing_emails', 'analytics', 'third_party_sharing'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE digilocker_doc_type AS ENUM (
    'aadhaar', 'pan', 'degree', 'marksheet_10th', 'marksheet_12th',
    'marksheet_graduation', 'passport', 'driving_license', 'other'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;
