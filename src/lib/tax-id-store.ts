/**
 * Tax identifier store.
 *
 * All access is funneled through the SQL RPCs added in migration 15 so
 * the symmetric encryption key is set in-transaction and never
 * persisted to the session. The store is responsible for:
 *
 *   - Validating user input against the in-memory registry
 *     (format + checksum).
 *   - Calling the RPC with the env-loaded encryption key.
 *   - Mirroring every read/write to `audit_log` (the RPCs do this for
 *     add / delete / admin-decrypt; list and get-one are read-only and
 *     audited at the API-route level so we don't write a row for
 *     every dashboard render).
 */
import { getServiceClient } from "@/lib/db";
import {
  maskLast4,
  validateAndNormalizeTaxId,
} from "@/lib/tax-id-registry";
import type { AddTaxIdInput } from "@/lib/schemas/tax-id";

export class TaxIdStoreError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = "TaxIdStoreError";
  }
}

export interface TaxIdRow {
  id: string;
  jurisdiction: string;
  identifierType: string;
  last4: string;
  verified: boolean;
  verifiedAt: string | null;
  verifiedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

interface RawTaxIdRow {
  id: string;
  user_id: string;
  jurisdiction: string;
  identifier_type: string;
  last4: string;
  verified: boolean;
  verified_at: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
}

function assertEncryptionKey(): string {
  const key = process.env.TAX_ID_ENCRYPTION_KEY;
  if (!key || key.length < 16) {
    throw new TaxIdStoreError(
      "TAX_ID_ENCRYPTION_KEY is not set or is too short (need >= 16 chars)",
      "encryption_key_missing",
    );
  }
  return key;
}

function fromRow(row: RawTaxIdRow): TaxIdRow {
  return {
    id: row.id,
    jurisdiction: row.jurisdiction,
    identifierType: row.identifier_type,
    last4: row.last4,
    verified: row.verified,
    verifiedAt: row.verified_at,
    verifiedBy: row.verified_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// =====================================================================
// Reads
// =====================================================================

/** List a user's tax IDs (metadata only, never the encrypted value). */
export async function listTaxIdsForUser(
  userId: string,
  filter: { jurisdiction?: string } = {},
): Promise<TaxIdRow[]> {
  const client = getServiceClient();
  let q = client
    .from("tax_identifiers")
    .select("id, user_id, jurisdiction, identifier_type, last4, verified, verified_at, verified_by, created_at, updated_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (filter.jurisdiction) {
    q = q.eq("jurisdiction", filter.jurisdiction);
  }
  const { data, error } = await q;
  if (error) {
    throw new TaxIdStoreError(error.message, error.code);
  }
  return (data ?? []).map((r) => fromRow(r as unknown as RawTaxIdRow));
}

/** Return one tax ID for the given user. Returns null if not found. */
export async function getTaxIdForUser(
  userId: string,
  id: string,
): Promise<TaxIdRow | null> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("tax_identifiers")
    .select("id, user_id, jurisdiction, identifier_type, last4, verified, verified_at, verified_by, created_at, updated_at")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new TaxIdStoreError(error.message, error.code);
  }
  if (!data) return null;
  return fromRow(data as unknown as RawTaxIdRow);
}

// =====================================================================
// Writes
// =====================================================================

export interface WriteContext {
  /** The user performing the action (the data principal for their own records, or a platform_admin for admin operations). */
  actorId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/** Add a new tax ID. Validates the value, encrypts via RPC, audit-logged. */
export async function addTaxId(
  ctx: WriteContext,
  userId: string,
  input: AddTaxIdInput,
): Promise<TaxIdRow> {
  // 1. Per-jurisdiction validation + normalization.
  const v = validateAndNormalizeTaxId(
    input.jurisdiction,
    input.identifierType,
    input.value,
  );
  if (!v.ok) {
    throw new TaxIdStoreError(v.error, "validation_failed");
  }

  // 2. Last-4 derived from the normalized value (so the DB row's last4
  //    matches the platform's maskLast4 output for the same input).
  const expectedLast4 = maskLast4(v.normalized);

  // 3. Encrypt + insert via the SQL RPC.
  const client = getServiceClient();
  const key = assertEncryptionKey();
  const { data, error } = await client.rpc("add_tax_id", {
    p_user_id: userId,
    p_jurisdiction: input.jurisdiction,
    p_identifier_type: input.identifierType,
    p_value: v.normalized,
    p_encryption_key: key,
    p_actor_id: ctx.actorId,
    p_ip_address: ctx.ipAddress ?? null,
    p_user_agent: ctx.userAgent ?? null,
  });
  if (error) {
    // unique_violation -> 23505 (Postgres) / "23505" (Supabase)
    if (error.code === "23505") {
      throw new TaxIdStoreError(
        "A tax ID for this jurisdiction and type is already on file",
        "duplicate",
      );
    }
    throw new TaxIdStoreError(error.message, error.code);
  }
  const result = data as { id: string; last4: string } | null;
  if (!result?.id) {
    throw new TaxIdStoreError("Add-tax-id RPC returned no id", "rpc_returned_no_id");
  }

  // 4. Re-read the row to return the full metadata (created_at etc.).
  const created = await getTaxIdForUser(userId, result.id);
  if (!created) {
    throw new TaxIdStoreError("Tax ID was added but could not be re-read");
  }
  // Sanity: the last4 returned by the RPC must match what we'd derive
  // locally. If they diverge, the DB function is computing differently
  // from the JS layer — surface it as an error.
  if (created.last4 !== expectedLast4) {
    throw new TaxIdStoreError(
      `last4 mismatch: RPC returned ${created.last4}, JS derived ${expectedLast4}`,
      "last4_mismatch",
    );
  }
  return created;
}

/** Remove a tax ID. The caller is responsible for verifying ownership. */
export async function deleteTaxId(
  ctx: WriteContext,
  userId: string,
  id: string,
): Promise<void> {
  // Ownership check: refuse to delete a row that isn't the caller's.
  const existing = await getTaxIdForUser(userId, id);
  if (!existing) {
    throw new TaxIdStoreError("Tax ID not found or not owned by caller", "not_found");
  }
  const client = getServiceClient();
  const { error } = await client.rpc("delete_tax_id", {
    p_id: id,
    p_actor_id: ctx.actorId,
    p_ip_address: ctx.ipAddress ?? null,
    p_user_agent: ctx.userAgent ?? null,
  });
  if (error) {
    throw new TaxIdStoreError(error.message, error.code);
  }
}

/**
 * Admin: decrypt a tax ID and return its plaintext value.
 * Caller (API route) is responsible for verifying platform_admin role.
 */
export async function adminDecryptTaxId(
  ctx: WriteContext,
  id: string,
): Promise<{
  id: string;
  userId: string;
  jurisdiction: string;
  identifierType: string;
  value: string;
}> {
  const client = getServiceClient();
  const key = assertEncryptionKey();
  const { data, error } = await client.rpc("admin_decrypt_tax_id", {
    p_id: id,
    p_encryption_key: key,
    p_actor_id: ctx.actorId,
    p_ip_address: ctx.ipAddress ?? null,
    p_user_agent: ctx.userAgent ?? null,
  });
  if (error) {
    throw new TaxIdStoreError(error.message, error.code);
  }
  const d = data as {
    id: string;
    user_id: string;
    jurisdiction: string;
    identifier_type: string;
    value: string;
  } | null;
  if (!d) {
    throw new TaxIdStoreError("Decrypt RPC returned no data");
  }
  return {
    id: d.id,
    userId: d.user_id,
    jurisdiction: d.jurisdiction,
    identifierType: d.identifier_type,
    value: d.value,
  };
}

// =====================================================================
// Re-exports
// =====================================================================

export { getTaxIdKind } from "@/lib/tax-id-registry";
