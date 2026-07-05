-- Migration: 20260702000005_init_applications.sql
-- Purpose: Student applications to opportunities.

CREATE TABLE IF NOT EXISTS public.applications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  opportunity_id  uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  status          application_status NOT NULL DEFAULT 'saved',
  notes           text,
  external_ref    text,                                    -- student's portal ref / ticket ID
  applied_at      timestamptz,
  decision_at     timestamptz,
  decision_notes  text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, opportunity_id)                      -- a student can only have one row per opportunity
);

CREATE INDEX IF NOT EXISTS applications_student_idx ON public.applications (student_id);
CREATE INDEX IF NOT EXISTS applications_opportunity_idx ON public.applications (opportunity_id);
CREATE INDEX IF NOT EXISTS applications_status_idx ON public.applications (status);

DROP TRIGGER IF EXISTS applications_set_updated_at ON public.applications;
CREATE TRIGGER applications_set_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Maintain timestamps when status changes to/from specific values
CREATE OR REPLACE FUNCTION public.set_application_status_timestamps()
RETURNS trigger AS $$
BEGIN
  IF NEW.status = 'applied' AND OLD.status <> 'applied' AND NEW.applied_at IS NULL THEN
    NEW.applied_at = now();
  END IF;
  IF NEW.status IN ('offer', 'rejected', 'withdrawn')
     AND OLD.status NOT IN ('offer', 'rejected', 'withdrawn')
     AND NEW.decision_at IS NULL THEN
    NEW.decision_at = now();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS applications_status_timestamps ON public.applications;
CREATE TRIGGER applications_status_timestamps
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.set_application_status_timestamps();
