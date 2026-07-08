-- Migration: 20260702000002_init_users_and_profiles.sql
-- Purpose: Users table (extends Supabase auth.users) and student profile.
--
-- On Supabase:  auth.users is provided by GoTrue; we reference it as a FK.
-- On plain Postgres: this migration will fail unless an auth.users table exists.
--   To test on plain Postgres, run scripts/init-plain-pg.sh first to stub it.

-- =====================================================================
-- users — application-side user metadata, 1:1 with auth.users
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.users (
  id              uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone           text UNIQUE,
  phone_verified  boolean NOT NULL DEFAULT false,
  role            user_role NOT NULL DEFAULT 'student',
  full_name       text,
  date_of_birth   date,        -- used for age-gate (DPDPA: under-18 needs parental consent)
  is_minor        boolean,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS users_role_idx ON public.users (role);
CREATE INDEX IF NOT EXISTS users_phone_idx ON public.users (phone);

-- Auto-update updated_at and is_minor
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Auto-calculate is_minor when date_of_birth changes
CREATE OR REPLACE FUNCTION public.update_is_minor()
RETURNS trigger AS $$
BEGIN
  IF NEW.date_of_birth IS NOT NULL THEN
    NEW.is_minor = NEW.date_of_birth > (CURRENT_DATE - INTERVAL '18 years');
  ELSE
    NEW.is_minor = NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_update_is_minor ON public.users;
CREATE TRIGGER users_update_is_minor
  BEFORE INSERT OR UPDATE OF date_of_birth ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.update_is_minor();

DROP TRIGGER IF EXISTS users_set_updated_at ON public.users;
CREATE TRIGGER users_set_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- On new auth.users signup, auto-create public.users row
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, phone, phone_verified)
  VALUES (NEW.id, NEW.phone, NEW.phone_confirmed_at IS NOT NULL)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger fires after Supabase auth inserts a new user
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- =====================================================================
-- profiles — student-specific data
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  user_id                  uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  target_countries         text[] NOT NULL DEFAULT '{}',  -- ISO-3166-1 alpha-2 codes
  intended_program_type    intended_program_type,
  budget_inr               numeric(12, 2),               -- upper-bound annual budget in INR
  current_education_level  text,                          -- e.g., 'B.Tech CSE, 3rd year'
  current_institution      text,
  graduation_year          int,
  gpa                      numeric(4, 2),                 -- 0.00 - 10.00
  english_test             jsonb,                         -- {type, score, date, expiry}
  work_experience_years    int NOT NULL DEFAULT 0,
  preferred_intake         text,                          -- e.g., 'Fall 2027'
  bio                      text,
  avatar_url               text,
  onboarding_completed     boolean NOT NULL DEFAULT false,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profiles_target_countries_idx ON public.profiles USING GIN (target_countries);
CREATE INDEX IF NOT EXISTS profiles_intake_idx ON public.profiles (preferred_intake);

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
