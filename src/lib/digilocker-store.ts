/**
 * Digilocker persistence layer.
 *
 * Wraps the `digilocker_documents` table with the consent + audit plumbing
 * required by DPDPA. Every write to the table is mirrored to:
 *   - `consent_records` (purpose, policy version, IP, UA)
 *   - `audit_log` (so an admin can prove when each doc was fetched/revoked)
 *
 * The raw Digilocker payload is stored in `digilocker_documents.document_data`
 * and is never returned to the UI — the API layer redacts it via
 * `redactDocumentData()` from src/lib/digilocker.ts before responding.
 */
import { getServiceClient } from "@/lib/db";
import { recordConsent } from "@/lib/consent";
import { redactDocumentData } from "@/lib/digilocker";
import type { DigilockerDocType } from "@/lib/schemas/digilocker";
import type { DigilockerDocSummary } from "@/lib/schemas/digilocker";

// =====================================================================
// Persist a freshly-fetched document
// =====================================================================

export interface PersistDigilockerDocInput {
  userId: string;
  docUri: string;
  docType: DigilockerDocType;
  issuer: string;
  issuedAt: string | null;
  expiresAt: string | null;
  documentData: Record<string, unknown>;
  purpose: string;
  policyVersion: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface PersistDigilockerDocResult {
  documentId: string;
  consentId: string;
  redacted: DigilockerDocSummary["redacted"];
}

/**
 * Store a Digilocker document. Steps:
 *   1. Record a fresh `consent_records` row with the given purpose.
 *   2. Insert the document row referencing the consent id.
 *   3. Write a `digilocker_document_fetched` row to `audit_log`.
 *   4. Return the document id + consent id + a redacted view of the data.
 *
 * Idempotent on (user_id, doc_uri): re-fetching the same URI does NOT create
 * a duplicate row. The existing document is re-pointed to the new consent and
 * `revoked_at` is cleared.
 */
export async function persistDigilockerDocument(
  input: PersistDigilockerDocInput,
): Promise<PersistDigilockerDocResult> {
  const client = getServiceClient();

  // Step 1: write the consent row. We treat "fetching" a document as a
  // single-purpose consent, so purpose is the caller-provided string.
  // It still flows through the standard `recordConsent` so the audit
  // pipeline is consistent.
  const { consentId } = await recordConsent({
    userId: input.userId,
    purpose: "document_storage",
    granted: true,
    policyVersion: input.policyVersion,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  // Step 2: upsert the document row. ON CONFLICT (user_id, doc_uri) updates
  // the existing row in-place, re-pointing it to the new consent and
  // re-activating if it had been revoked.
  const { data, error } = await client
    .from("digilocker_documents")
    .upsert(
      {
        user_id: input.userId,
        doc_uri: input.docUri,
        doc_type: input.docType,
        document_data: input.documentData,
        consent_id: consentId,
        issuer: input.issuer,
        issued_at: input.issuedAt,
        expires_at: input.expiresAt,
        revoked_at: null,
        fetched_at: new Date().toISOString(),
      },
      { onConflict: "user_id,doc_uri" },
    )
    .select("id")
    .single();

  if (error || !data) {
    throw new DigilockerStoreError(
      `Failed to persist document: ${error?.message ?? "no row returned"}`,
    );
  }

  // Step 3: audit log.
  await client.from("audit_log").insert({
    user_id: input.userId,
    action: "digilocker_document_fetched",
    resource_type: "digilocker_document",
    resource_id: data.id,
    ip_address: input.ipAddress ?? null,
    user_agent: input.userAgent ?? null,
    metadata: {
      doc_uri: input.docUri,
      doc_type: input.docType,
      issuer: input.issuer,
      consent_id: consentId,
      purpose: input.purpose,
      policy_version: input.policyVersion,
    },
  });

  return {
    documentId: data.id,
    consentId,
    redacted: redactDocumentData(input.docType, input.documentData),
  };
}

// =====================================================================
// List a user's documents
// =====================================================================

export async function listUserDigilockerDocuments(
  userId: string,
  opts: { includeRevoked?: boolean } = {},
): Promise<DigilockerDocSummary[]> {
  const client = getServiceClient();
  let query = client
    .from("digilocker_documents")
    .select("id, doc_uri, doc_type, issuer, issued_at, expires_at, fetched_at, revoked_at, consent_id, document_data")
    .eq("user_id", userId)
    .order("fetched_at", { ascending: false });
  if (!opts.includeRevoked) {
    query = query.is("revoked_at", null);
  }
  const { data, error } = await query;
  if (error) {
    throw new DigilockerStoreError(`Failed to list documents: ${error.message}`);
  }
  return (data ?? []).map((row) => toSummary(row as RawDigilockerRow));
}

interface RawDigilockerRow {
  id: string;
  doc_uri: string;
  doc_type: DigilockerDocType;
  issuer: string | null;
  issued_at: string | null;
  expires_at: string | null;
  fetched_at: string;
  revoked_at: string | null;
  consent_id: string;
  document_data: Record<string, unknown>;
}

function toSummary(row: RawDigilockerRow): DigilockerDocSummary {
  return {
    id: row.id,
    docUri: row.doc_uri,
    docType: row.doc_type,
    issuer: row.issuer,
    issuedAt: row.issued_at,
    expiresAt: row.expires_at,
    fetchedAt: row.fetched_at,
    revokedAt: row.revoked_at,
    consentId: row.consent_id,
    redacted: redactDocumentData(row.doc_type, row.document_data),
  };
}

// =====================================================================
// Revoke (soft-delete the local copy, preserve the consent record)
// =====================================================================

export interface RevokeDigilockerDocInput {
  userId: string;
  documentId: string;
  note?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface RevokeDigilockerDocResult {
  documentId: string;
  revokedAt: string;
}

/**
 * Revoke a stored Digilocker document.
 *
 * Per DPDPA, revocation of consent does not retroactively erase the proof
 * that consent was given. We therefore:
 *   1. Set `digilocker_documents.revoked_at` (soft delete; the row remains
 *      but the UI filters it out by default).
 *   2. NULL out `digilocker_documents.document_data` so the actual content
 *      is purged from the database (the consent row in `consent_records` is
 *      untouched and remains auditable).
 *   3. Write a `consent_withdrawn` row to `consent_records` with
 *      `parent_id` pointing at the original consent.
 *   4. Write a `digilocker_document_revoked` row to `audit_log`.
 */
export async function revokeDigilockerDocument(
  input: RevokeDigilockerDocInput,
): Promise<RevokeDigilockerDocResult> {
  const client = getServiceClient();

  // Look up the document first to capture the original consent id + policy version.
  const { data: existing, error: lookupErr } = await client
    .from("digilocker_documents")
    .select("id, doc_uri, doc_type, consent_id")
    .eq("id", input.documentId)
    .eq("user_id", input.userId)
    .maybeSingle();

  if (lookupErr || !existing) {
    throw new DigilockerStoreError(
      `Document not found: ${lookupErr?.message ?? input.documentId}`,
    );
  }

  // 1 + 2: soft delete + null out the data payload.
  const { error: updateErr } = await client
    .from("digilocker_documents")
    .update({
      revoked_at: new Date().toISOString(),
      document_data: {},
    })
    .eq("id", input.documentId);

  if (updateErr) {
    throw new DigilockerStoreError(
      `Failed to soft-delete document: ${updateErr.message}`,
    );
  }

  // 3: write the consent withdrawal row. We re-use the original policy
  // version by reading the consent record.
  const { data: origConsent, error: consentErr } = await client
    .from("consent_records")
    .select("policy_version")
    .eq("id", (existing as { consent_id: string }).consent_id)
    .maybeSingle();

  if (consentErr || !origConsent) {
    throw new DigilockerStoreError(
      `Original consent row not found: ${consentErr?.message ?? "missing"}`,
    );
  }

  await recordConsent({
    userId: input.userId,
    purpose: "document_storage",
    granted: false,
    policyVersion: (origConsent as { policy_version: string }).policy_version,
    parentId: (existing as { consent_id: string }).consent_id,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  // 4: audit log.
  await client.from("audit_log").insert({
    user_id: input.userId,
    action: "digilocker_document_revoked",
    resource_type: "digilocker_document",
    resource_id: input.documentId,
    ip_address: input.ipAddress ?? null,
    user_agent: input.userAgent ?? null,
    metadata: {
      doc_uri: (existing as { doc_uri: string }).doc_uri,
      doc_type: (existing as { doc_type: DigilockerDocType }).doc_type,
      note: input.note ?? null,
    },
  });

  return {
    documentId: input.documentId,
    revokedAt: new Date().toISOString(),
  };
}

// =====================================================================
// Errors
// =====================================================================

export class DigilockerStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DigilockerStoreError";
  }
}
