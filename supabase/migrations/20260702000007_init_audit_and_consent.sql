-- Migration: 20260702000007_init_audit_and_consent.sql
-- Purpose: DPDPA-mandated audit log and consent records.

-- =====================================================================
-- audit_log — every read/write of personal data is recorded here
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.audit_log (
  id              bigserial PRIMARY KEY,
  user_id         uuid REFERENCES public.users(id) ON DELETE SET NULL,
  action          text NOT NULL,                           -- e.g., 'read_profile', 'export_data', 'consent_granted'
  resource_type   text,                                    -- e.g., 'profile', 'application'
  resource_id     text,                                    -- string to support non-uuid ids
  ip_address      inet,
  user_agent      text,
  metadata        jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_log_user_idx ON public.audit_log (user_id);
CREATE INDEX IF NOT EXISTS audit_log_action_idx ON public.audit_log (action);
CREATE INDEX IF NOT EXISTS audit_log_created_idx ON public.audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_resource_idx ON public.audit_log (resource_type, resource_id);

-- Append-only: prevent updates and deletes
CREATE OR REPLACE FUNCTION public.audit_log_immutable()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_log_no_update ON public.audit_log;
CREATE TRIGGER audit_log_no_update
  BEFORE UPDATE OR DELETE ON public.audit_log
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_immutable();

-- =====================================================================
-- consent_records — granular, time-stamped consent with withdrawal
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.consent_records (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  purpose         consent_purpose NOT NULL,
  granted         boolean NOT NULL,
  policy_version  text NOT NULL,                           -- version of the privacy policy user agreed to
  ip_address      inet,
  user_agent      text,
  parent_id       uuid REFERENCES public.consent_records(id) ON DELETE SET NULL,  -- for withdrawal records
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consent_records_user_idx ON public.consent_records (user_id);
CREATE INDEX IF NOT EXISTS consent_records_purpose_idx ON public.consent_records (purpose);
CREATE INDEX IF NOT EXISTS consent_records_user_purpose_active_idx
  ON public.consent_records (user_id, purpose)
  WHERE granted = true AND parent_id IS NULL;

-- View: latest active consent per user/purpose
CREATE OR REPLACE VIEW public.current_consents AS
SELECT DISTINCT ON (user_id, purpose)
  id, user_id, purpose, granted, policy_version, created_at
FROM public.consent_records
WHERE parent_id IS NULL
ORDER BY user_id, purpose, created_at DESC;
