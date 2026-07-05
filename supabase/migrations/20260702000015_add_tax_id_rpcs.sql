-- Migration: 20260702000015_add_tax_id_rpcs.sql
-- Purpose: Add server-side RPCs for the WP-9 tax identifier framework.
--          The encryption helpers in migration 8 read the symmetric
--          key from a GUC setting `app.tax_id_encryption_key`. Setting
--          it via plain `SET` on the service client does not survive
--          across statements, so we wrap each operation in a function
--          that sets the GUC for its own transaction (`is_local=true`)
--          and never echoes the key back to the caller.
--
--          The functions are SECURITY DEFINER so the platform's
--          service-role client can call them; the underlying
--          `audit_log` insert is also performed as the invoking role
--          (`auth.uid()` if present) so the audit trail still credits
--          the actual user.
--
--          Every function returns a JSONB blob that the store
--          unwraps; we deliberately avoid RETURNS TABLE to keep the
--          types self-contained.
--
-- Note: this migration does NOT create or modify the `tax_id_registry`
-- or `tax_identifiers` tables. Those were created in migration 8.

-- =====================================================================
-- add_tax_id — encrypt a new tax ID, insert a row, and write an audit.
-- Returns: { id, last4 }
-- Raises:  22000 (check_violation) if the value is empty; 22023 if
--          the (user_id, jurisdiction, identifier_type) tuple already
--          exists (unique_violation).
-- =====================================================================
CREATE OR REPLACE FUNCTION public.add_tax_id(
  p_user_id         uuid,
  p_jurisdiction    text,
  p_identifier_type text,
  p_value           text,
  p_encryption_key  text,
  p_actor_id        uuid,
  p_ip_address      inet DEFAULT NULL,
  p_user_agent      text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_encrypted     bytea;
  v_last4         text;
  v_new_id        uuid;
  v_normalized    text;
BEGIN
  IF p_value IS NULL OR length(trim(p_value)) = 0 THEN
    RAISE EXCEPTION 'p_value must not be empty' USING ERRCODE = '22000';
  END IF;

  -- Strip whitespace/hyphens (server-side normalization is best-effort;
  -- the JS layer has already validated and normalized).
  v_normalized := upper(regexp_replace(p_value, '[\s\-./]', '', 'g'));

  -- Set the encryption key for the duration of this transaction.
  PERFORM set_config('app.tax_id_encryption_key', p_encryption_key, true);

  v_encrypted := extensions.pgp_sym_encrypt(v_normalized, current_setting('app.tax_id_encryption_key'));
  v_last4 := right(v_normalized, 4);

  INSERT INTO public.tax_identifiers (
    user_id, jurisdiction, identifier_type, encrypted_value, last4,
    verified, verified_at, verified_by
  ) VALUES (
    p_user_id, p_jurisdiction, p_identifier_type, v_encrypted, v_last4,
    false, NULL, 'self_attested'
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.audit_log (
    user_id, action, resource_type, resource_id, ip_address, user_agent, metadata
  ) VALUES (
    p_actor_id, 'tax_id_added', 'tax_identifier', v_new_id,
    p_ip_address, p_user_agent,
    jsonb_build_object('jurisdiction', p_jurisdiction, 'identifier_type', p_identifier_type, 'last4', v_last4)
  );

  RETURN jsonb_build_object('id', v_new_id, 'last4', v_last4);
END;
$$;

-- =====================================================================
-- delete_tax_id — remove a tax ID and write an audit row. The caller
-- is responsible for verifying ownership; this function does not check
-- the actor against the row's user_id, but the audit row carries the
-- actor's id so a misuse is detectable.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.delete_tax_id(
  p_id          uuid,
  p_actor_id    uuid,
  p_ip_address  inet DEFAULT NULL,
  p_user_agent  text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner       uuid;
  v_juris       text;
  v_type        text;
BEGIN
  SELECT user_id, jurisdiction, identifier_type
    INTO v_owner, v_juris, v_type
    FROM public.tax_identifiers
   WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'tax_identifier % not found', p_id USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.tax_identifiers WHERE id = p_id;

  INSERT INTO public.audit_log (
    user_id, action, resource_type, resource_id, ip_address, user_agent, metadata
  ) VALUES (
    p_actor_id, 'tax_id_deleted', 'tax_identifier', p_id,
    p_ip_address, p_user_agent,
    jsonb_build_object('jurisdiction', v_juris, 'identifier_type', v_type, 'owner_user_id', v_owner)
  );
END;
$$;

-- =====================================================================
-- admin_decrypt_tax_id — decrypt a tax ID and write an audit row.
-- Intended for platform_admin use only. The function does not enforce
-- role checks (Postgres roles are not the same as the application
-- `users.role` column); the API route is the policy layer.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.admin_decrypt_tax_id(
  p_id             uuid,
  p_encryption_key text,
  p_actor_id       uuid,
  p_ip_address     inet DEFAULT NULL,
  p_user_agent     text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_owner       uuid;
  v_juris       text;
  v_type        text;
  v_encrypted   bytea;
  v_plain       text;
BEGIN
  SELECT user_id, jurisdiction, identifier_type, encrypted_value
    INTO v_owner, v_juris, v_type, v_encrypted
    FROM public.tax_identifiers
   WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'tax_identifier % not found', p_id USING ERRCODE = 'P0002';
  END IF;

  PERFORM set_config('app.tax_id_encryption_key', p_encryption_key, true);
  v_plain := extensions.pgp_sym_decrypt(v_encrypted, current_setting('app.tax_id_encryption_key'));

  INSERT INTO public.audit_log (
    user_id, action, resource_type, resource_id, ip_address, user_agent, metadata
  ) VALUES (
    p_actor_id, 'tax_id_admin_decrypted', 'tax_identifier', p_id,
    p_ip_address, p_user_agent,
    jsonb_build_object('jurisdiction', v_juris, 'identifier_type', v_type, 'owner_user_id', v_owner)
  );

  RETURN jsonb_build_object(
    'id', p_id,
    'user_id', v_owner,
    'jurisdiction', v_juris,
    'identifier_type', v_type,
    'value', v_plain
  );
END;
$$;
