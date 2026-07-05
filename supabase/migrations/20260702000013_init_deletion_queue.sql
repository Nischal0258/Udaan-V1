-- Migration: 20260702000013_init_deletion_queue.sql
-- Purpose: Account deletion queue for DPDPA-compliant purges.
--
-- The Digital Personal Data Protection Act 2023 grants data principals
-- the right to erasure. The platform's policy is to:
--   1. Soft-delete the account immediately (set is_deleted + deleted_at on users).
--      This blocks further logins (RLS in conjunction with the auth check
--      in src/lib/auth.ts).
--   2. Schedule a hard-purge of PII after a 30-day grace period (during
--      which the user can cancel by signing in).
--   3. Anonymize / drop dependent rows (profiles, applications, etc.)
--      when the purge runs.
--
-- This migration creates the queue + the soft-delete columns on users.
-- The actual purge processor is a separate background job (out of scope
-- for this milestone; see docs/ARCHITECTURE.md in WP-12).

-- =====================================================================
-- account_deletion_queue
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.account_deletion_queue (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reason          text NOT NULL,                              -- see DeleteAccountInput schema
  note            text,
  requested_at    timestamptz NOT NULL DEFAULT now(),
  scheduled_for   timestamptz NOT NULL DEFAULT (now() + INTERVAL '30 days'),
  status          text NOT NULL DEFAULT 'pending',            -- 'pending' | 'cancelled' | 'purged' | 'failed'
  cancelled_at    timestamptz,
  purged_at       timestamptz,
  error           text,
  UNIQUE (user_id)                                            -- one active request per user
);

CREATE INDEX IF NOT EXISTS deletion_queue_status_idx
  ON public.account_deletion_queue (status, scheduled_for);

-- =====================================================================
-- Soft-delete columns on public.users
-- =====================================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS users_active_idx ON public.users (is_deleted) WHERE is_deleted = false;

-- =====================================================================
-- RLS: deletion queue
-- =====================================================================
-- Users can read their own queue entries. Only the service role writes
-- (the request goes through the auth API which uses getServiceClient).
-- Platform admins can read all entries.

ALTER TABLE public.account_deletion_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_deletion_queue FORCE ROW LEVEL SECURITY;

CREATE POLICY deletion_queue_select_own ON public.account_deletion_queue
  FOR SELECT USING (user_id = auth.uid() OR public.is_platform_admin());
