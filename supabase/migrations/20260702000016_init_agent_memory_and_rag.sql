-- Migration: 20260702000016_init_agent_memory_and_rag.sql
-- Purpose: WP-11 — long-term agent memory + helpers for RAG.
--
-- Adds:
--   1. agent_memory  — per-user key/value long-term memory (preferences, goals).
--   2. match_universities — semantic search over partner universities (read-only).
--   3. agent_rag_query_audit — best-effort audit of every RAG query (so the
--      platform admin can see what users asked for, even when the LLM
--      does not get to respond).
--
-- Short-term memory (a single conversation thread) is already provided
-- by the agent_sessions table from migration 6.

-- =====================================================================
-- agent_memory
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.agent_memory (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key           text NOT NULL,
  value         jsonb NOT NULL,
  last_used_at  timestamptz NOT NULL DEFAULT now(),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT agent_memory_user_key_unique UNIQUE (user_id, key)
);

COMMENT ON TABLE public.agent_memory IS
  'Per-user long-term memory for the AI mentor. Keys are namespaced (e.g. "preference:country", "goal:study_field"). Values are JSONB.';

CREATE INDEX IF NOT EXISTS agent_memory_user_idx
  ON public.agent_memory (user_id);
CREATE INDEX IF NOT EXISTS agent_memory_last_used_idx
  ON public.agent_memory (last_used_at DESC);

DROP TRIGGER IF EXISTS agent_memory_set_updated_at ON public.agent_memory;
CREATE TRIGGER agent_memory_set_updated_at
  BEFORE UPDATE ON public.agent_memory
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================================
-- RLS on agent_memory
-- =====================================================================

ALTER TABLE public.agent_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_memory FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS agent_memory_select_own ON public.agent_memory;
CREATE POLICY agent_memory_select_own
  ON public.agent_memory FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS agent_memory_insert_own ON public.agent_memory;
CREATE POLICY agent_memory_insert_own
  ON public.agent_memory FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS agent_memory_update_own ON public.agent_memory;
CREATE POLICY agent_memory_update_own
  ON public.agent_memory FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS agent_memory_delete_own ON public.agent_memory;
CREATE POLICY agent_memory_delete_own
  ON public.agent_memory FOR DELETE
  USING (auth.uid() = user_id);

-- Platform admin can read every row (audit, debugging).
DROP POLICY IF EXISTS agent_memory_admin_select ON public.agent_memory;
CREATE POLICY agent_memory_admin_select
  ON public.agent_memory FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role = 'platform_admin'
    )
  );

-- =====================================================================
-- match_universities (semantic search over partner universities)
-- =====================================================================
--
-- Universities do not currently have an embedding column. For WP-11 we
-- add a lightweight RPC that returns active universities matching the
-- filters. The Opportunity Researcher also calls match_opportunities
-- (from migration 4) for richer RAG; this function is the fallback when
-- the student asks about universities rather than programs.

CREATE OR REPLACE FUNCTION public.match_universities(
  filter_country text DEFAULT NULL,
  match_count int DEFAULT 10
)
RETURNS TABLE (
  id        uuid,
  name      text,
  slug      text,
  country   text,
  status    public.university_status
)
LANGUAGE sql STABLE
AS $$
  SELECT
    u.id,
    u.name,
    u.slug,
    u.country,
    u.status
  FROM public.universities u
  WHERE u.status = 'active'
    AND (filter_country IS NULL OR u.country = filter_country)
  ORDER BY u.name ASC
  LIMIT match_count;
$$;

-- =====================================================================
-- agent_rag_query_audit (best-effort, used by the RAG module)
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.agent_rag_query_audit (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id      uuid REFERENCES public.agent_sessions(id) ON DELETE SET NULL,
  query_text      text NOT NULL,
  top_k           int NOT NULL,
  threshold       float NOT NULL,
  result_count    int NOT NULL,
  retrieval_ms    int NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.agent_rag_query_audit IS
  'Audit row for every RAG retrieval. Used for observability and to satisfy the DPDPA "right to know" requirement.';

CREATE INDEX IF NOT EXISTS agent_rag_query_audit_user_idx
  ON public.agent_rag_query_audit (user_id);
CREATE INDEX IF NOT EXISTS agent_rag_query_audit_session_idx
  ON public.agent_rag_query_audit (session_id);

ALTER TABLE public.agent_rag_query_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_rag_query_audit FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS agent_rag_query_audit_select_own ON public.agent_rag_query_audit;
CREATE POLICY agent_rag_query_audit_select_own
  ON public.agent_rag_query_audit FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS agent_rag_query_audit_insert_own ON public.agent_rag_query_audit;
CREATE POLICY agent_rag_query_audit_insert_own
  ON public.agent_rag_query_audit FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS agent_rag_query_audit_admin_select ON public.agent_rag_query_audit;
CREATE POLICY agent_rag_query_audit_admin_select
  ON public.agent_rag_query_audit FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role = 'platform_admin'
    )
  );
