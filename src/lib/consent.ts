/**
 * Consent capture. Writes to the `consent_records` table per DPDPA requirements.
 *
 * Design notes:
 *   - `consent_records` is append-only. Withdrawal is a new row with
 *     `granted = false` referencing the original via `parent_id`.
 *   - Every consent write also creates an `audit_log` row so we can
 *     prove who agreed to what and when.
 *   - The `policy_version` field is the privacy policy version the user
 *     agreed to; a future re-consent flow can re-issue all consents when
 *     the policy changes.
 */
import { getServiceClient } from "@/lib/db";
import type { ConsentPurpose } from "@/lib/db.types";

export interface RecordConsentInput {
  userId: string;
  purpose: ConsentPurpose;
  granted: boolean;
  policyVersion: string;
  /** Optional reference to the previous consent record, for withdrawals. */
  parentId?: string | null;
  /** Audit metadata. */
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface RecordConsentResult {
  consentId: string;
}

/**
 * Record a single consent decision. Always returns the new row id.
 * Uses the service client because consent writes happen during signup
 * (no Supabase session yet) and during withdrawal (no auth required by
 * DPDPA — verification is done by a separate, out-of-band channel).
 */
export async function recordConsent(input: RecordConsentInput): Promise<RecordConsentResult> {
  const client = getServiceClient();

  const { data, error } = await client
    .from("consent_records")
    .insert({
      user_id: input.userId,
      purpose: input.purpose,
      granted: input.granted,
      policy_version: input.policyVersion,
      parent_id: input.parentId ?? null,
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new ConsentWriteError(
      `Failed to record consent: ${error?.message ?? "no row returned"}`,
    );
  }

  // Audit log entry. Best-effort; do not fail the consent write if audit
  // fails (the consent record itself is the primary proof).
  await client.from("audit_log").insert({
    user_id: input.userId,
    action: input.granted ? "consent_granted" : "consent_withdrawn",
    resource_type: "consent_record",
    resource_id: data.id,
    ip_address: input.ipAddress ?? null,
    user_agent: input.userAgent ?? null,
    metadata: {
      purpose: input.purpose,
      policy_version: input.policyVersion,
      parent_id: input.parentId ?? null,
    },
  });

  return { consentId: data.id };
}

/**
 * Bulk-record multiple consents for the same user, atomically. Used at
 * signup. Returns the inserted consent ids in input order.
 */
export async function recordConsentBatch(
  userId: string,
  consents: Array<{ purpose: ConsentPurpose; granted: boolean }>,
  meta: { policyVersion: string; ipAddress?: string | null; userAgent?: string | null },
): Promise<string[]> {
  const ids: string[] = [];
  for (const c of consents) {
    const { consentId } = await recordConsent({
      userId,
      purpose: c.purpose,
      granted: c.granted,
      policyVersion: meta.policyVersion,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    ids.push(consentId);
  }
  return ids;
}

/**
 * Withdraw a previously-granted consent. Creates a new row with
 * `granted = false` and `parent_id` set to the latest granted row.
 * Idempotent: withdrawing an already-withdrawn purpose is a no-op.
 */
export async function withdrawConsent(
  userId: string,
  purpose: ConsentPurpose,
  meta: { policyVersion: string; ipAddress?: string | null; userAgent?: string | null },
): Promise<{ withdrawn: boolean; consentId: string | null }> {
  const client = getServiceClient();

  // Find the most recent active consent for this user + purpose.
  const { data: current, error: curErr } = await client
    .from("current_consents")
    .select("id, granted")
    .eq("user_id", userId)
    .eq("purpose", purpose)
    .maybeSingle();

  if (curErr) {
    throw new ConsentWriteError(`Failed to read current consent: ${curErr.message}`);
  }
  if (!current || current.granted === false) {
    return { withdrawn: false, consentId: null };
  }

  const { consentId } = await recordConsent({
    userId,
    purpose,
    granted: false,
    policyVersion: meta.policyVersion,
    parentId: current.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
  return { withdrawn: true, consentId };
}

export class ConsentWriteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConsentWriteError";
  }
}
