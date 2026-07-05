-- Migration: 20260702000006_init_agent_sessions.sql
-- Purpose: AI multi-agent session persistence and message history.

CREATE TABLE IF NOT EXISTS public.agent_sessions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  thread_id       text NOT NULL,                           -- groups multiple turns of a conversation
  parent_session  uuid REFERENCES public.agent_sessions(id) ON DELETE SET NULL,
  intent          text,                                    -- what the supervisor decided the user wanted
  sub_agent       text,                                    -- which sub-agent handled the turn
  messages        jsonb NOT NULL DEFAULT '[]'::jsonb,      -- full LangChain message history
  cost_usd        numeric(10, 6) NOT NULL DEFAULT 0,       -- cumulative cost in USD
  token_count_in  int NOT NULL DEFAULT 0,
  token_count_out int NOT NULL DEFAULT 0,
  status          session_status NOT NULL DEFAULT 'active',
  started_at      timestamptz NOT NULL DEFAULT now(),
  ended_at        timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agent_sessions_student_idx ON public.agent_sessions (student_id);
CREATE INDEX IF NOT EXISTS agent_sessions_thread_idx ON public.agent_sessions (thread_id);
CREATE INDEX IF NOT EXISTS agent_sessions_status_idx ON public.agent_sessions (status);
CREATE INDEX IF NOT EXISTS agent_sessions_started_idx ON public.agent_sessions (started_at DESC);

DROP TRIGGER IF EXISTS agent_sessions_set_updated_at ON public.agent_sessions;
CREATE TRIGGER agent_sessions_set_updated_at
  BEFORE UPDATE ON public.agent_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
