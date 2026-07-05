-- Migration: 20260702000003_init_universities_and_partnerships.sql
-- Purpose: Universities and partnerships. Public-read for active universities.

-- =====================================================================
-- universities
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.universities (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  slug            text UNIQUE NOT NULL,
  country         text NOT NULL,                          -- ISO-3166-1 alpha-2
  city            text,
  website         text,
  logo_url        text,
  description     text,
  founded_year    int,
  ranking_global  int,                                     -- e.g., QS ranking
  status          university_status NOT NULL DEFAULT 'prospect',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS universities_country_idx ON public.universities (country);
CREATE INDEX IF NOT EXISTS universities_status_idx ON public.universities (status);
CREATE INDEX IF NOT EXISTS universities_name_trgm_idx ON public.universities USING GIN (name gin_trgm_ops);

-- Enable trigram extension for fuzzy name search
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

DROP TRIGGER IF EXISTS universities_set_updated_at ON public.universities;
CREATE TRIGGER universities_set_updated_at
  BEFORE UPDATE ON public.universities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================================
-- partnerships
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.partnerships (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id       uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  partnership_type    partnership_type NOT NULL,
  partnership_since   date NOT NULL,
  partnership_until   date,
  document_url        text,                                -- partnership agreement PDF
  notes               text,
  status              partnership_status NOT NULL DEFAULT 'active',
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS partnerships_university_idx ON public.partnerships (university_id);
CREATE INDEX IF NOT EXISTS partnerships_status_idx ON public.partnerships (status);

DROP TRIGGER IF EXISTS partnerships_set_updated_at ON public.partnerships;
CREATE TRIGGER partnerships_set_updated_at
  BEFORE UPDATE ON public.partnerships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
