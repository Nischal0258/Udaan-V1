-- Migration: 20260702000009_init_rls_policies.sql
-- Purpose: Row-Level Security policies enforcing DPDPA least-privilege access.
--
-- Design principle: DENY by default, explicit GRANT per role.
-- Users can only access their own data. Public-read only on explicitly
-- public tables (published opportunities, active universities).

-- =====================================================================
-- Helper functions
-- =====================================================================

-- Returns true if the current user is a platform admin.
-- Uses Supabase auth.uid() to look up the public.users row.
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'platform_admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Returns true if the current user is a university admin for the given
-- university. Note: for v1, university admin management is not built;
-- this function is a placeholder for WP-7.
CREATE OR REPLACE FUNCTION public.is_university_admin_of(p_university_id uuid)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'university_admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- =====================================================================
-- Enable RLS on every table
-- =====================================================================

ALTER TABLE public.users                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.universities             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partnerships             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_sessions           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digilocker_documents     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_identifiers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_id_registry          ENABLE ROW LEVEL SECURITY;

-- =====================================================================
-- users
-- =====================================================================

-- Users can read their own row
CREATE POLICY users_select_own ON public.users
  FOR SELECT USING (id = auth.uid() OR public.is_platform_admin());

-- Users can update their own row (except role — enforced via separate policy)
CREATE POLICY users_update_own ON public.users
  FOR UPDATE USING (id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (
    (id = auth.uid() AND role = (SELECT role FROM public.users WHERE id = auth.uid()))
    OR public.is_platform_admin()
  );

-- Platform admin full access
CREATE POLICY users_admin_all ON public.users
  FOR ALL USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- =====================================================================
-- profiles
-- =====================================================================

CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (user_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY profiles_delete_own ON public.profiles
  FOR DELETE USING (user_id = auth.uid() OR public.is_platform_admin());

-- =====================================================================
-- universities — public read for active, admin write
-- =====================================================================

CREATE POLICY universities_public_read ON public.universities
  FOR SELECT USING (
    status = 'active' OR public.is_platform_admin() OR public.is_university_admin_of(id)
  );

CREATE POLICY universities_admin_write ON public.universities
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- =====================================================================
-- partnerships — public read for active, admin write
-- =====================================================================

CREATE POLICY partnerships_public_read ON public.partnerships
  FOR SELECT USING (
    status = 'active' OR public.is_platform_admin()
  );

CREATE POLICY partnerships_admin_write ON public.partnerships
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- =====================================================================
-- opportunities — public read for published, admin write
-- =====================================================================

CREATE POLICY opportunities_public_read ON public.opportunities
  FOR SELECT USING (
    status = 'published' OR public.is_platform_admin()
  );

CREATE POLICY opportunities_admin_write ON public.opportunities
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- =====================================================================
-- applications — student reads/writes own, admin full
-- =====================================================================

CREATE POLICY applications_select_own ON public.applications
  FOR SELECT USING (student_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY applications_insert_own ON public.applications
  FOR INSERT WITH CHECK (student_id = auth.uid());

CREATE POLICY applications_update_own ON public.applications
  FOR UPDATE USING (student_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (student_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY applications_delete_own ON public.applications
  FOR DELETE USING (student_id = auth.uid() OR public.is_platform_admin());

-- =====================================================================
-- agent_sessions — student reads/writes own, admin full
-- =====================================================================

CREATE POLICY agent_sessions_select_own ON public.agent_sessions
  FOR SELECT USING (student_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY agent_sessions_insert_own ON public.agent_sessions
  FOR INSERT WITH CHECK (student_id = auth.uid());

CREATE POLICY agent_sessions_update_own ON public.agent_sessions
  FOR UPDATE USING (student_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (student_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY agent_sessions_delete_own ON public.agent_sessions
  FOR DELETE USING (student_id = auth.uid() OR public.is_platform_admin());

-- =====================================================================
-- audit_log — append-only, admin reads
-- =====================================================================

-- Only the service role (via SECURITY DEFINER functions) and platform admins
-- can SELECT. No UPDATE or DELETE policies — the trigger blocks them anyway.
CREATE POLICY audit_log_admin_read ON public.audit_log
  FOR SELECT USING (public.is_platform_admin());

-- Inserts are done by SECURITY DEFINER trigger functions; no policy needed
-- for the public role to insert.

-- =====================================================================
-- consent_records — user reads/writes own
-- =====================================================================

CREATE POLICY consent_select_own ON public.consent_records
  FOR SELECT USING (user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY consent_insert_own ON public.consent_records
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- Consent records are append-only at the application level; updates are
-- expressed as new "withdrawal" records with granted=false.

-- =====================================================================
-- digilocker_documents — user reads/writes own
-- =====================================================================

CREATE POLICY digilocker_select_own ON public.digilocker_documents
  FOR SELECT USING (user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY digilocker_insert_own ON public.digilocker_documents
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY digilocker_update_own ON public.digilocker_documents
  FOR UPDATE USING (user_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY digilocker_delete_own ON public.digilocker_documents
  FOR DELETE USING (user_id = auth.uid() OR public.is_platform_admin());

-- =====================================================================
-- tax_identifiers — user reads/writes own
-- =====================================================================

CREATE POLICY tax_id_select_own ON public.tax_identifiers
  FOR SELECT USING (user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY tax_id_insert_own ON public.tax_identifiers
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY tax_id_update_own ON public.tax_identifiers
  FOR UPDATE USING (user_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY tax_id_delete_own ON public.tax_identifiers
  FOR DELETE USING (user_id = auth.uid() OR public.is_platform_admin());

-- =====================================================================
-- tax_id_registry — public read (drives the form UI)
-- =====================================================================

CREATE POLICY tax_id_registry_public_read ON public.tax_id_registry
  FOR SELECT USING (is_active = true OR public.is_platform_admin());

CREATE POLICY tax_id_registry_admin_write ON public.tax_id_registry
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());
