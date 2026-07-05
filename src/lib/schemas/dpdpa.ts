/**
 * Zod schemas for the DPDPA data-principal-rights surface.
 *
 * These schemas validate the bodies of the `/api/dpdpa/*` route
 * handlers. The shape is intentionally narrow — every accepted
 * input must be representable in the corresponding DB column.
 *
 * The 6 DPDPA endpoints (per the WP-12 deliverable):
 *   1. POST /api/dpdpa/export          (right to data portability)
 *   2. POST /api/dpdpa/correct         (right to correction)
 *   3. POST /api/dpdpa/delete          (right to erasure — alias of
 *                                       /api/auth/delete-account but
 *                                       exposed as a DPDPA-named entry
 *                                       point so the UI links to it)
 *   4. POST /api/dpdpa/consent/withdraw (right to withdraw consent)
 *   5. POST /api/dpdpa/grievance       (right to grievance redressal)
 *   6. GET  /api/dpdpa/nominee
 *      POST /api/dpdpa/nominee         (right to nominate)
 */
import { z } from "zod";

// =====================================================================
// Common
// =====================================================================

/** Every API call must be tagged with the policy version the principal
 *  is operating under. The current version is `1.0.0`; bumping it forces
 *  a re-consent flow. */
export const DPDPA_POLICY_VERSION = "1.0.0";

export const grievanceCategorySchema = z.enum([
  "data_export",
  "data_correction",
  "data_deletion",
  "consent_withdrawal",
  "unauthorized_access",
  "other",
]);
export type GrievanceCategoryInput = z.infer<typeof grievanceCategorySchema>;

// =====================================================================
// 1) Data export
// =====================================================================

/** Optional "format" hint. We currently only support JSON. The
 *  endpoint streams a JSON object — no PDF/CSV — for v1. */
export const exportRequestSchema = z.object({
  format: z.literal("json").default("json"),
  /** Optional human note (free text, capped). */
  note: z.string().min(0).max(500).optional(),
});
export type ExportRequestInput = z.infer<typeof exportRequestSchema>;

// =====================================================================
// 2) Data correction
// =====================================================================

/** Each correction targets a specific field on a specific table. We
 *  restrict the surface to fields the principal is actually allowed to
 *  edit (profile.full_name, profile.bio, profile.current_institution,
 *  etc.). */
export const correctionFieldSchema = z.enum([
  "profile.full_name",
  "profile.bio",
  "profile.current_institution",
  "profile.current_education_level",
  "profile.graduation_year",
  "profile.gpa",
  "profile.preferred_intake",
  "user.full_name",
]);
export type CorrectionField = z.infer<typeof correctionFieldSchema>;

export const correctionEntrySchema = z.object({
  field: correctionFieldSchema,
  /** The new value as a string. We re-validate per-field in the API
   *  layer (e.g. grad year is an int, gpa is a number). */
  value: z.string().min(1).max(2000),
  reason: z.string().min(0).max(500).optional(),
});
export type CorrectionEntryInput = z.infer<typeof correctionEntrySchema>;

export const correctionRequestSchema = z.object({
  corrections: z.array(correctionEntrySchema).min(1).max(20),
  policyVersion: z.string().min(1).default(DPDPA_POLICY_VERSION),
  note: z.string().min(0).max(500).optional(),
});
export type CorrectionRequestInput = z.infer<typeof correctionRequestSchema>;

// =====================================================================
// 3) Data deletion (mirror of /api/auth/delete-account)
// =====================================================================

export const dpdpaDeleteRequestSchema = z.object({
  reason: z.enum([
    "user_request",
    "consent_withdrawn_all",
    "platform_purge",
    "fraud",
  ]),
  note: z.string().min(0).max(1000).optional(),
  /** Acknowledge that the deletion is a 30-day soft-delete followed by
   *  a hard purge; the principal can cancel during the grace period by
   *  signing in. */
  acknowledgedGracePeriod: z.literal(true),
});
export type DpdpaDeleteRequestInput = z.infer<typeof dpdpaDeleteRequestSchema>;

// =====================================================================
// 4) Consent withdrawal
// =====================================================================

export const consentWithdrawSchema = z.object({
  purpose: z.enum([
    "account_creation",
    "profile_storage",
    "mentor_chat_memory",
    "document_storage",
    "marketing_emails",
    "analytics",
    "third_party_sharing",
    "all", // sentinel meaning "withdraw every currently-granted purpose"
  ]),
  policyVersion: z.string().min(1).default(DPDPA_POLICY_VERSION),
  note: z.string().min(0).max(500).optional(),
});
export type ConsentWithdrawInput = z.infer<typeof consentWithdrawSchema>;

// =====================================================================
// 5) Grievance
// =====================================================================

export const grievanceCreateSchema = z.object({
  subject: z.string().min(5).max(200),
  body: z.string().min(10).max(4000),
  category: grievanceCategorySchema,
  contactEmail: z.string().email().max(320).optional().or(z.literal("")),
});
export type GrievanceCreateInput = z.infer<typeof grievanceCreateSchema>;

// =====================================================================
// 6) Nominee
// =====================================================================

export const nomineeRelationshipSchema = z.enum([
  "parent",
  "guardian",
  "spouse",
  "sibling",
  "other",
]);

export const nomineePermissionSchema = z.enum([
  "read_profile",
  "request_export",
  "request_correction",
  "file_grievance",
]);

export const nomineeCreateSchema = z.object({
  fullName: z.string().min(1).max(120),
  relationship: nomineeRelationshipSchema,
  email: z.string().email().max(320).optional().or(z.literal("")),
  phone: z
    .string()
    .regex(/^\+?[0-9 ()-]{6,20}$/)
    .optional()
    .or(z.literal("")),
  // Permissions is optional and may be empty: a nominee with no
  // permissions is permitted (a placeholder row the principal can
  // extend later). The API layer is free to enforce a non-empty list
  // for sensitive operations.
  permissions: z.array(nomineePermissionSchema).max(10).default([]),
});
export type NomineeCreateInput = z.infer<typeof nomineeCreateSchema>;

export const nomineeUpdateSchema = nomineeCreateSchema
  .partial()
  .extend({
    isActive: z.boolean().optional(),
  });
export type NomineeUpdateInput = z.infer<typeof nomineeUpdateSchema>;
