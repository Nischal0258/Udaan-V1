-- Migration: 20260702000017_init_dpdpa_grievance_and_nominee.sql
-- Purpose: DPDPA §14 grievance register and §18 nominee management.
--
-- These two tables close the data-principal-rights surface from
-- WP-12. Both are RLS-locked (principal can read/write their own
-- rows; platform_admin can read all rows; no cross-principal access).
-- Every state change is mirrored to audit_log from the API layer.

-- =====================================================================
-- grievances — DPDPA §14 data-principal grievance register
-- =====================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'grievance_status') THEN
    CREATE TYPE public.grievance_status AS ENUM (
      'open',            -- submitted by principal
      'acknowledged',    -- platform has confirmed receipt
      'in_progress',     -- assigned to a responder
      'resolved',        -- closed with a resolution note
      'rejected'         -- closed without resolution (e.g., not a DPDPA matter)
    );
  END IF;
END$$;

CREATE TABLE IF NOT EXISTS public.grievances (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject         text NOT NULL,                              -- short summary; max 200 chars enforced in app
  body            text NOT NULL,                              -- full grievance text; max 4000 chars enforced in app
  category        text NOT NULL,                              -- 'data_export' | 'data_correction' | 'data_deletion' | 'consent_withdrawal' | 'other'
  contact_email   text,                                       -- optional; defaults to profile email if null
  status          public.grievance_status NOT NULL DEFAULT 'open',
  resolution_note text,                                       -- populated when status -> resolved
  assigned_to     uuid REFERENCES public.users(id) ON DELETE SET NULL,  -- platform_admin handling it
  acknowledged_at timestamptz,
  resolved_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS grievances_user_idx    ON public.grievances (user_id);
CREATE INDEX IF NOT EXISTS grievances_status_idx  ON public.grievances (status);
CREATE INDEX IF NOT EXISTS grievances_created_idx ON public.grievances (created_at DESC);

ALTER TABLE public.grievances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grievances FORCE  ROW LEVEL SECURITY;

DROP POLICY IF EXISTS grievances_principal_rw ON public.grievances;
CREATE POLICY grievances_principal_rw ON public.grievances
  FOR ALL
  USING       (user_id = auth.uid())
  WITH CHECK  (user_id = auth.uid());

DROP POLICY IF EXISTS grievances_admin_read ON public.grievances;
CREATE POLICY grievances_admin_read ON public.grievances
  FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'platform_admin')
  );

DROP POLICY IF EXISTS grievances_admin_update ON public.grievances;
CREATE POLICY grievances_admin_update ON public.grievances
  FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'platform_admin')
  );

-- Maintain updated_at on UPDATE
DROP TRIGGER IF EXISTS grievances_set_updated_at ON public.grievances;
CREATE TRIGGER grievances_set_updated_at
  BEFORE UPDATE ON public.grievances
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================================
-- nominees — DPDPA §18 nominee for personal-data decisions
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.nominees (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  full_name       text NOT NULL,
  relationship    text NOT NULL,                              -- 'parent' | 'guardian' | 'spouse' | 'sibling' | 'other'
  email           text,
  phone           text,
  -- What the nominee is allowed to do on the principal's behalf.
  -- Stored as text[] for forward-compatibility; the API layer
  -- enforces the canonical permission set.
  permissions     text[] NOT NULL DEFAULT '{}'::text[],       -- e.g., {'read_profile', 'request_export'}
  is_active       boolean NOT NULL DEFAULT true,
  verified_at     timestamptz,                                -- set when the nominee confirms via email/OTP
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, full_name, relationship)
);

CREATE INDEX IF NOT EXISTS nominees_user_idx   ON public.nominees (user_id);
CREATE INDEX IF NOT EXISTS nominees_active_idx ON public.nominees (user_id) WHERE is_active = true;

ALTER TABLE public.nominees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nominees FORCE  ROW LEVEL SECURITY;

DROP POLICY IF EXISTS nominees_principal_rw ON public.nominees;
CREATE POLICY nominees_principal_rw ON public.nominees
  FOR ALL
  USING       (user_id = auth.uid())
  WITH CHECK  (user_id = auth.uid());

DROP POLICY IF EXISTS nominees_admin_read ON public.nominees;
CREATE POLICY nominees_admin_read ON public.nominees
  FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'platform_admin')
  );

DROP TRIGGER IF EXISTS nominees_set_updated_at ON public.nominees;
CREATE TRIGGER nominees_set_updated_at
  BEFORE UPDATE ON public.nominees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
