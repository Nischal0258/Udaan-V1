/**
 * Zod schemas for Digilocker-related inputs and outputs.
 *
 * Digilocker document types in the platform mirror the `digilocker_doc_type`
 * PostgreSQL enum from supabase/migrations/20260702000001_init_enums_and_extensions.sql.
 *
 * The "consent screen" must collect a per-fetch purpose and a policy version
 * so the consent row written to `consent_records` is a clean DPDPA artefact.
 */
import { z } from "zod";

export const DIGILOCKER_DOC_TYPES = [
  "aadhaar",
  "pan",
  "degree",
  "marksheet_10th",
  "marksheet_12th",
  "marksheet_graduation",
  "passport",
  "driving_license",
  "other",
] as const;

export type DigilockerDocType = (typeof DIGILOCKER_DOC_TYPES)[number];

// =====================================================================
// Request: fetch a specific document from Digilocker
// =====================================================================

export const fetchDigilockerDocSchema = z.object({
  /** Digilocker document URI (e.g. "in.gov.uidai-AADHAAR-XXXX-XXXX-XXXX"). */
  docUri: z.string().trim().min(1, "Document URI is required").max(512),
  /** Type of document to classify it for downstream UX. */
  docType: z.enum(DIGILOCKER_DOC_TYPES),
  /**
   * Free-form purpose string. Required for the consent row.
   * Examples: "profile_verification", "scholarship_application".
   */
  purpose: z.string().trim().min(3, "Purpose must be at least 3 characters").max(120),
  /** Policy version the user agreed to. Captured for DPDPA auditability. */
  policyVersion: z.string().min(1, "Policy version required").max(32),
});

export type FetchDigilockerDocInput = z.infer<typeof fetchDigilockerDocSchema>;

// =====================================================================
// Response shapes
// =====================================================================

/**
 * A redacted view of a stored Digilocker document. The raw `document_data`
 * payload from Digilocker is never returned to the client verbatim — only
 * safe, labelled fields (name, masked id, dob, etc.).
 */
export const digilockerDocSummarySchema = z.object({
  id: z.string().uuid(),
  docUri: z.string(),
  docType: z.enum(DIGILOCKER_DOC_TYPES),
  issuer: z.string().nullable(),
  issuedAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  fetchedAt: z.string(),
  revokedAt: z.string().nullable(),
  /** Consent id pointing at consent_records; useful for audit links. */
  consentId: z.string().uuid(),
  /** Pre-extracted safe fields. Server chooses which fields to surface. */
  redacted: z.object({
    name: z.string().nullable().optional(),
    maskedId: z.string().nullable().optional(),
    dob: z.string().nullable().optional(),
    gender: z.string().nullable().optional(),
    address: z.string().nullable().optional(),
  }),
});

export type DigilockerDocSummary = z.infer<typeof digilockerDocSummarySchema>;

// =====================================================================
// Revoke
// =====================================================================

export const revokeDigilockerDocSchema = z.object({
  /** Optional human note (e.g. "rejected by partner"). */
  note: z.string().max(500).optional(),
});

export type RevokeDigilockerDocInput = z.infer<typeof revokeDigilockerDocSchema>;
