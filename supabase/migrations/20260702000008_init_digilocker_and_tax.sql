-- Migration: 20260702000008_init_digilocker_and_tax.sql
-- Purpose: Digilocker document storage and international tax identifiers
--          (encrypted at rest via pgcrypto).

-- =====================================================================
-- digilocker_documents — verified documents pulled with user consent
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.digilocker_documents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  doc_uri         text NOT NULL,                           -- Digilocker URI, e.g., 'in.gov.uidai-AADHAAR-...'
  doc_type        digilocker_doc_type NOT NULL,
  document_data   jsonb NOT NULL,                          -- verified payload from Digilocker
  consent_id      uuid NOT NULL REFERENCES public.consent_records(id) ON DELETE RESTRICT,
  issuer          text,                                    -- issuing authority
  issued_at       date,
  expires_at      date,
  fetched_at      timestamptz NOT NULL DEFAULT now(),
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, doc_uri)
);

CREATE INDEX IF NOT EXISTS digilocker_docs_user_idx ON public.digilocker_documents (user_id);
CREATE INDEX IF NOT EXISTS digilocker_docs_type_idx ON public.digilocker_documents (doc_type);
CREATE INDEX IF NOT EXISTS digilocker_docs_active_idx
  ON public.digilocker_documents (user_id) WHERE revoked_at IS NULL;

-- =====================================================================
-- tax_identifiers — international tax IDs (US, EU, Arab jurisdictions)
-- Encrypted at rest using pgcrypto with a server-side key from GUC setting.
-- =====================================================================

-- Country + identifier type registry. Keeping this as data (not a hard-coded
-- enum) makes adding new jurisdictions a one-row insert.
CREATE TABLE IF NOT EXISTS public.tax_id_registry (
  jurisdiction     text NOT NULL,                          -- ISO-3166-1 alpha-2 country
  identifier_type  text NOT NULL,                          -- e.g., 'SSN', 'ITIN', 'Steuer-ID'
  display_name     text NOT NULL,                          -- shown in the UI
  regex_pattern    text,                                   -- format validation
  checksum_fn      text,                                   -- optional: name of a SQL function
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (jurisdiction, identifier_type)
);

-- Seed common jurisdictions (US, EU, Arab)
INSERT INTO public.tax_id_registry (jurisdiction, identifier_type, display_name, regex_pattern) VALUES
  -- United States
  ('US', 'SSN',       'Social Security Number',       '^[0-9]{3}-?[0-9]{2}-?[0-9]{4}$'),
  ('US', 'ITIN',      'Individual Taxpayer ID Number', '^[0-9]{3}-?[0-9]{2}-?[0-9]{4}$'),
  ('US', 'EIN',       'Employer Identification Number','^[0-9]{2}-?[0-9]{7}$'),
  -- United Kingdom
  ('GB', 'UTR',       'Unique Taxpayer Reference',    '^[0-9]{10}$'),
  ('GB', 'NIN',       'National Insurance Number',    '^[A-CEGHJ-PR-TW-Z]{2}[0-9]{6}[A-D]$'),
  -- Germany
  ('DE', 'Steuer-ID', 'Steuerliche Identifikationsnummer', '^[0-9]{11}$'),
  -- France
  ('FR', 'SPI',       'Numero fiscal de reference',   '^[0-9]{13}$'),
  -- Spain
  ('ES', 'NIF',       'Numero de Identificacion Fiscal', '^[0-9XYZ][0-9]{7}[A-Z]$'),
  -- Italy
  ('IT', 'CF',        'Codice Fiscale',                '^[A-Z]{6}[0-9]{2}[A-Z][0-9]{2}[A-Z][0-9]{3}[A-Z]$'),
  -- Netherlands
  ('NL', 'BSN',       'Burgerservicenummer',          '^[0-9]{9}$'),
  -- Ireland
  ('IE', 'PPS',       'Personal Public Service Number','^[0-9]{7}[A-Z]{1,2}$'),
  -- UAE
  ('AE', 'TRN',       'Tax Registration Number',      '^[0-9]{15}$'),
  ('AE', 'EmiratesID', 'Emirates ID',                 '^[0-9]{15}$'),
  -- Saudi Arabia
  ('SA', 'TIN',       'Tax Identification Number',    '^[0-9]{10}$'),
  -- Qatar
  ('QA', 'TIN',       'Tax Identification Number',    '^[0-9]{10}$')
ON CONFLICT (jurisdiction, identifier_type) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.tax_identifiers (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  jurisdiction      text NOT NULL,
  identifier_type   text NOT NULL,
  encrypted_value   bytea NOT NULL,                        -- pgcrypto-encrypted
  last4             text NOT NULL,                         -- for safe display
  verified          boolean NOT NULL DEFAULT false,
  verified_at       timestamptz,
  verified_by       text,                                  -- 'self_attested' | 'partner_api' | 'manual'
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (jurisdiction, identifier_type) REFERENCES public.tax_id_registry(jurisdiction, identifier_type),
  UNIQUE (user_id, jurisdiction, identifier_type)
);

CREATE INDEX IF NOT EXISTS tax_identifiers_user_idx ON public.tax_identifiers (user_id);

DROP TRIGGER IF EXISTS tax_identifiers_set_updated_at ON public.tax_identifiers;
CREATE TRIGGER tax_identifiers_set_updated_at
  BEFORE UPDATE ON public.tax_identifiers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================================
-- Encryption helpers — read the symmetric key from a server-side setting.
-- The setting is set in the application server via:
--   SET LOCAL app.tax_id_encryption_key = '<key>';
-- and rotated by re-issuing the setting on connection.
-- =====================================================================

-- Encrypt a tax ID value. Returns bytea.
CREATE OR REPLACE FUNCTION public.encrypt_tax_id(plaintext text)
RETURNS bytea AS $$
DECLARE
  key text;
BEGIN
  key := current_setting('app.tax_id_encryption_key', true);
  IF key IS NULL OR key = '' THEN
    RAISE EXCEPTION 'app.tax_id_encryption_key is not set';
  END IF;
  RETURN extensions.pgp_sym_encrypt(plaintext, key);
END;
$$ LANGUAGE plpgsql;

-- Decrypt a tax ID value. Returns text. Requires the same key.
CREATE OR REPLACE FUNCTION public.decrypt_tax_id(ciphertext bytea)
RETURNS text AS $$
DECLARE
  key text;
BEGIN
  key := current_setting('app.tax_id_encryption_key', true);
  IF key IS NULL OR key = '' THEN
    RAISE EXCEPTION 'app.tax_id_encryption_key is not set';
  END IF;
  RETURN extensions.pgp_sym_decrypt(ciphertext, key);
END;
$$ LANGUAGE plpgsql;
