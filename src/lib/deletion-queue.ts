/**
 * Account deletion queue. Implements the user-facing portion of the
 * DPDPA "right to erasure" obligation.
 *
 * Flow:
 *   1. User calls requestDeletion() via the API.
 *   2. We mark the user as soft-deleted (is_deleted = true) so they can
 *      no longer sign in. The 30-day grace period is also recorded.
 *   3. A background job (out of scope here) sweeps the queue, anonymizes
 *      dependent rows (profile, applications, agent_sessions), and
 *      eventually hard-deletes the auth.users row.
 *   4. User can cancel by signing in again during the grace period.
 *
 * Every state change is mirrored in audit_log.
 */
import { getServiceClient } from "@/lib/db";
import type { DeleteAccountInput } from "@/lib/schemas/auth";

export interface DeletionRequestResult {
  ticketId: string;
  scheduledFor: string; // ISO timestamp
  /** Human-readable grace-period end, for the user UI. */
  gracePeriodDays: number;
}

const GRACE_PERIOD_DAYS = 30;

/**
 * Queue a deletion request. Soft-deletes the user immediately and writes
 * a row to the deletion queue with the 30-day scheduled purge date.
 * Idempotent: if a request already exists, the existing ticket id is
 * returned and the user remains soft-deleted.
 */
export async function requestDeletion(
  userId: string,
  input: DeleteAccountInput,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<DeletionRequestResult> {
  const client = getServiceClient();

  // Idempotency: if a pending ticket already exists, return it.
  const { data: existing } = await client
    .from("account_deletion_queue")
    .select("id, scheduled_for")
    .eq("user_id", userId)
    .eq("status", "pending")
    .maybeSingle();

  if (existing) {
    return {
      ticketId: existing.id,
      scheduledFor: existing.scheduled_for,
      gracePeriodDays: GRACE_PERIOD_DAYS,
    };
  }

  // Insert the queue row.
  const { data: inserted, error: insErr } = await client
    .from("account_deletion_queue")
    .insert({
      user_id: userId,
      reason: input.reason,
      note: input.note ?? null,
    })
    .select("id, scheduled_for")
    .single();

  if (insErr || !inserted) {
    throw new DeletionQueueError(
      `Failed to enqueue deletion: ${insErr?.message ?? "no row returned"}`,
    );
  }

  // Soft-delete the user.
  const { error: upErr } = await client
    .from("users")
    .update({ is_deleted: true, deleted_at: new Date().toISOString() })
    .eq("id", userId);

  if (upErr) {
    // Best-effort: if the soft-delete fails, roll back the queue entry so
    // we don't have a queue row for a still-active user.
    await client.from("account_deletion_queue").delete().eq("id", inserted.id);
    throw new DeletionQueueError(`Failed to soft-delete user: ${upErr.message}`);
  }

  // Audit log.
  await client.from("audit_log").insert({
    user_id: userId,
    action: "account_deletion_requested",
    resource_type: "user",
    resource_id: userId,
    ip_address: meta.ipAddress ?? null,
    user_agent: meta.userAgent ?? null,
    metadata: {
      reason: input.reason,
      note: input.note ?? null,
      ticket_id: inserted.id,
      scheduled_for: inserted.scheduled_for,
    },
  });

  return {
    ticketId: inserted.id,
    scheduledFor: inserted.scheduled_for,
    gracePeriodDays: GRACE_PERIOD_DAYS,
  };
}

/**
 * Cancel a pending deletion. Used by the grace-period "I changed my mind"
 * flow. Re-activates the user.
 */
export async function cancelDeletion(
  userId: string,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<{ cancelled: boolean }> {
  const client = getServiceClient();

  const { data: existing } = await client
    .from("account_deletion_queue")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "pending")
    .maybeSingle();

  if (!existing) return { cancelled: false };

  const { error: qErr } = await client
    .from("account_deletion_queue")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("id", existing.id);

  if (qErr) {
    throw new DeletionQueueError(`Failed to cancel deletion: ${qErr.message}`);
  }

  const { error: uErr } = await client
    .from("users")
    .update({ is_deleted: false, deleted_at: null })
    .eq("id", userId);

  if (uErr) {
    throw new DeletionQueueError(`Failed to re-activate user: ${uErr.message}`);
  }

  await client.from("audit_log").insert({
    user_id: userId,
    action: "account_deletion_cancelled",
    resource_type: "user",
    resource_id: userId,
    ip_address: meta.ipAddress ?? null,
    user_agent: meta.userAgent ?? null,
    metadata: { ticket_id: existing.id },
  });

  return { cancelled: true };
}

export class DeletionQueueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeletionQueueError";
  }
}
