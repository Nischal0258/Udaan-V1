-- Migration: 20260702000004_init_opportunities.sql
-- Purpose: Opportunities (study/work/professional/scholarship) with semantic
--          search via pgvector.
--
-- Embedding dimension is 768 — matches Google's text-embedding-004 output.
-- If you switch to a different embedding model, run:
--   ALTER TABLE opportunities ALTER COLUMN embedding TYPE vector(<new_dim>) USING embedding::vector(<new_dim>);

-- =====================================================================
-- opportunities
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.opportunities (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type                opportunity_type NOT NULL,
  title               text NOT NULL,
  slug                text UNIQUE,
  description         text NOT NULL,
  short_summary       text,                                -- 1-2 sentences for cards
  host_organization   text NOT NULL,                       -- university name or company name
  country             text NOT NULL,                       -- ISO-3166-1 alpha-2
  city                text,
  program             text,                                -- e.g., 'MS Data Science'
  university_id       uuid REFERENCES public.universities(id) ON DELETE SET NULL,
  deadline            timestamptz,
  tuition_or_cost_inr numeric(12, 2),                      -- nullable for free programs
  currency_native     text,                                -- for non-INR display
  cost_native         numeric(14, 2),
  eligibility         text,
  language_requirements text,
  application_url     text,
  tags                text[] NOT NULL DEFAULT '{}',
  status              opportunity_status NOT NULL DEFAULT 'draft',
  embedding           extensions.vector(768),              -- for semantic search
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  published_at        timestamptz
);

CREATE INDEX IF NOT EXISTS opportunities_type_idx ON public.opportunities (type);
CREATE INDEX IF NOT EXISTS opportunities_country_idx ON public.opportunities (country);
CREATE INDEX IF NOT EXISTS opportunities_status_idx ON public.opportunities (status);
CREATE INDEX IF NOT EXISTS opportunities_deadline_idx ON public.opportunities (deadline);
CREATE INDEX IF NOT EXISTS opportunities_tags_idx ON public.opportunities USING GIN (tags);
CREATE INDEX IF NOT EXISTS opportunities_university_idx ON public.opportunities (university_id);

-- HNSW index for fast approximate nearest neighbour search on embeddings.
-- Chosen over IVFFLAT because HNSW handles updates better and we expect
-- frequent embedding refreshes as opportunities are updated.
CREATE INDEX IF NOT EXISTS opportunities_embedding_hnsw_idx
  ON public.opportunities USING hnsw (embedding extensions.vector_cosine_ops)
  WHERE embedding IS NOT NULL;

DROP TRIGGER IF EXISTS opportunities_set_updated_at ON public.opportunities;
CREATE TRIGGER opportunities_set_updated_at
  BEFORE UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================================
-- Helper function: search opportunities by semantic similarity
-- =====================================================================

CREATE OR REPLACE FUNCTION public.match_opportunities(
  query_embedding   extensions.vector(768),
  match_count       int DEFAULT 10,
  match_threshold   float DEFAULT 0.7,
  filter_country    text DEFAULT NULL,
  filter_type       opportunity_type DEFAULT NULL
)
RETURNS TABLE (
  id              uuid,
  title           text,
  short_summary   text,
  host_organization text,
  country         text,
  type            opportunity_type,
  deadline        timestamptz,
  similarity      float
)
LANGUAGE sql STABLE
AS $$
  SELECT
    o.id,
    o.title,
    o.short_summary,
    o.host_organization,
    o.country,
    o.type,
    o.deadline,
    1 - (o.embedding <=> query_embedding) AS similarity
  FROM public.opportunities o
  WHERE o.status = 'published'
    AND o.embedding IS NOT NULL
    AND 1 - (o.embedding <=> query_embedding) > match_threshold
    AND (filter_country IS NULL OR o.country = filter_country)
    AND (filter_type IS NULL OR o.type = filter_type)
  ORDER BY o.embedding <=> query_embedding
  LIMIT match_count;
$$;
