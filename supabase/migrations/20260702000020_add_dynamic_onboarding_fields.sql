-- Migration: 20260702000020_add_dynamic_onboarding_fields.sql
-- Purpose: Add dynamic onboarding fields to support multiple pathways (Domestic vs International, Study vs Work)

DO $$ BEGIN
  CREATE TYPE primary_goal AS ENUM ('study_india', 'study_abroad', 'work_india', 'work_abroad');
EXCEPTION WHEN duplicate_object THEN null; END $$;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS primary_goal primary_goal,
ADD COLUMN IF NOT EXISTS entrance_exams text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS preferred_locations text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS expected_salary numeric(12, 2),
ADD COLUMN IF NOT EXISTS expected_salary_currency text,
ADD COLUMN IF NOT EXISTS fields_of_interest text[] DEFAULT '{}';
