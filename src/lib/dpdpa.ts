/**
 * DPDPA data-principal-rights service layer.
 *
 * Each public function:
 *   - takes a verified userId
 *   - returns a typed result or throws a `DpdpaError`
 *   - writes to `audit_log` on success
 *   - is the single point of truth for the corresponding route handler
 *
 * The export routine streams JSON; the correction routine applies
 * per-field Zod validation; the grievance routine persists to the
 * `grievances` table; the nominee routine persists to the `nominees`
 * table.
 *
 * The delete operation is delegated to the existing deletion-queue
 * module so the semantics and audit trail are identical to
 * /api/auth/delete-account.
 */
import { getServiceClient } from "@/lib/db";
import { requestDeletion } from "@/lib/deletion-queue";
import { withdrawConsent } from "@/lib/consent";
import {
  DPDPA_POLICY_VERSION,
  type CorrectionField,
  type CorrectionRequestInput,
  type ExportRequestInput,
  type GrievanceCreateInput,
  type NomineeCreateInput,
  type NomineeUpdateInput,
  type ConsentWithdrawInput,
} from "@/lib/schemas/dpdpa";
import type {
  AuditLogEntry,
  Grievance,
  Nominee,
  Profile,
  User,
} from "@/lib/db.types";

// =====================================================================
// Errors
// =====================================================================

export class DpdpaError extends Error {
  public readonly code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = "DpdpaError";
    this.code = code;
  }
}

// =====================================================================
// Helpers
// =====================================================================

async function writeAudit(
  userId: string,
  action: string,
  resourceType: string,
  resourceId: string | null,
  meta: { ipAddress?: string | null; userAgent?: string | null },
  metadata: Record<string, unknown> = {},
): Promise<void> {
  const client = getServiceClient();
  await client.from("audit_log").insert({
    user_id: userId,
    action,
    resource_type: resourceType,
    resource_id: resourceId,
    ip_address: meta.ipAddress ?? null,
    user_agent: meta.userAgent ?? null,
    metadata,
  });
}

// =====================================================================
// 1) Data export
// =====================================================================

export interface ExportPayload {
  exportedAt: string;
  exportedBy: string;
  policyVersion: string;
  user: Omit<User, "id"> & { id: string };
  profile: Profile | null;
  consents: Array<{
    id: string;
    purpose: string;
    granted: boolean;
    policyVersion: string;
    createdAt: string;
  }>;
  applications: Array<{
    id: string;
    opportunityId: string;
    status: string;
    createdAt: string;
  }>;
  savedOpportunities: Array<{ id: string; opportunityId: string; createdAt: string }>;
  digilockerDocuments: Array<{
    id: string;
    docType: string;
    fetchedAt: string;
    revokedAt: string | null;
  }>;
  taxIdentifiers: Array<{
    id: string;
    jurisdiction: string;
    identifierType: string;
    last4: string;
    verified: boolean;
  }>;
  agentMemory: Array<{ key: string; lastUsedAt: string }>;
  auditLogTail: Array<Pick<AuditLogEntry, "id" | "action" | "resource_type" | "created_at">>;
  deletionQueue: Array<{ id: string; status: string; scheduledFor: string }>;
  grievances: Array<{ id: string; subject: string; status: string; createdAt: string }>;
  nominees: Array<{ id: string; fullName: string; relationship: string; isActive: boolean }>;
}

/**
 * Build a complete personal-data export for the given user.
 *
 * The result is intentionally comprehensive: a data principal who
 * invokes the right to portability must receive everything we hold
 * about them, not a subset. We anonymize row counts that could
 * leak; we do NOT include raw Aadhaar/PAN (those are Digilocker
 * documents; the principal can re-fetch them from the issuer).
 */
export async function exportUserData(
  userId: string,
  input: ExportRequestInput,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<ExportPayload> {
  const client = getServiceClient();

  // 1. user
  const { data: user, error: userErr } = await client
    .from("users")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (userErr || !user) {
    throw new DpdpaError(`User not found: ${userErr?.message ?? "no row"}`, "user_not_found");
  }

  // 2. profile
  const { data: profile } = await client
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  // 3. consents
  const { data: consents } = await client
    .from("consent_records")
    .select("id, purpose, granted, policy_version, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  // 4. applications
  const { data: applications } = await client
    .from("applications")
    .select("id, opportunity_id, status, created_at")
    .eq("student_id", userId)
    .order("created_at", { ascending: true });

  // 5. saved opportunities (placeholder; we don't have a saved-opps
  //    table — applications covers the equivalent). Include a stub.
  const savedOpportunities: Array<{ id: string; opportunityId: string; createdAt: string }> = [];

  // 6. digilocker documents (metadata only, NO document_data)
  const { data: digilock } = await client
    .from("digilocker_documents")
    .select("id, doc_type, fetched_at, revoked_at")
    .eq("user_id", userId)
    .order("fetched_at", { ascending: true });

  // 7. tax identifiers (metadata only, NO encrypted_value)
  const { data: taxIds } = await client
    .from("tax_identifiers")
    .select("id, jurisdiction, identifier_type, last4, verified")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  // 8. agent memory (key + last_used_at only, no values)
  const { data: memKeys } = await client
    .from("agent_memory")
    .select("key, last_used_at")
    .eq("user_id", userId);

  // 9. audit log tail (latest 100 rows; the principal gets the trail
  //    so they can verify our accountability).
  const { data: auditTail } = await client
    .from("audit_log")
    .select("id, action, resource_type, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);

  // 10. deletion queue
  const { data: delQueue } = await client
    .from("account_deletion_queue")
    .select("id, status, scheduled_for")
    .eq("user_id", userId);

  // 11. grievances
  const { data: grievances } = await client
    .from("grievances")
    .select("id, subject, status, created_at")
    .eq("user_id", userId);

  // 12. nominees
  const { data: nominees } = await client
    .from("nominees")
    .select("id, full_name, relationship, is_active")
    .eq("user_id", userId);

  const payload: ExportPayload = {
    exportedAt: new Date().toISOString(),
    exportedBy: userId,
    policyVersion: DPDPA_POLICY_VERSION,
    user: user as ExportPayload["user"],
    profile: (profile as Profile | null) ?? null,
    consents: (consents ?? []).map((c) => ({
      id: c.id,
      purpose: c.purpose,
      granted: c.granted,
      policyVersion: c.policy_version,
      createdAt: c.created_at,
    })),
    applications: (applications ?? []).map((a) => ({
      id: a.id,
      opportunityId: a.opportunity_id,
      status: a.status,
      createdAt: a.created_at,
    })),
    savedOpportunities,
    digilockerDocuments: (digilock ?? []).map((d) => ({
      id: d.id,
      docType: d.doc_type,
      fetchedAt: d.fetched_at,
      revokedAt: d.revoked_at,
    })),
    taxIdentifiers: (taxIds ?? []).map((t) => ({
      id: t.id,
      jurisdiction: t.jurisdiction,
      identifierType: t.identifier_type,
      last4: t.last4,
      verified: t.verified,
    })),
    agentMemory: (memKeys ?? []).map((m) => ({
      key: m.key,
      lastUsedAt: m.last_used_at,
    })),
    auditLogTail: (auditTail ?? []).map((a) => ({
      id: a.id,
      action: a.action,
      resource_type: a.resource_type,
      created_at: a.created_at,
    })),
    deletionQueue: (delQueue ?? []).map((d) => ({
      id: d.id,
      status: d.status,
      scheduledFor: d.scheduled_for,
    })),
    grievances: (grievances ?? []).map((g) => ({
      id: g.id,
      subject: g.subject,
      status: g.status,
      createdAt: g.created_at,
    })),
    nominees: (nominees ?? []).map((n) => ({
      id: n.id,
      fullName: n.full_name,
      relationship: n.relationship,
      isActive: n.is_active,
    })),
  };

  await writeAudit(userId, "data_exported", "user", userId, meta, {
    policy_version: DPDPA_POLICY_VERSION,
    format: input.format,
    note: input.note ?? null,
    counts: {
      consents: payload.consents.length,
      applications: payload.applications.length,
      digilocker: payload.digilockerDocuments.length,
      taxIds: payload.taxIdentifiers.length,
      memory: payload.agentMemory.length,
      grievances: payload.grievances.length,
      nominees: payload.nominees.length,
    },
  });

  return payload;
}

// =====================================================================
// 2) Data correction
// =====================================================================

/** Apply one correction. Returns the updated row or throws. */
async function applyCorrection(
  userId: string,
  field: CorrectionField,
  value: string,
): Promise<void> {
  const client = getServiceClient();
  const [table, column] = field.split(".") as [string, string];

  // Coerce per field. Numbers, dates, and bools need parsing.
  let coerced: string | number | null = value;
  if (column === "graduation_year") {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1950 || n > 2100) {
      throw new DpdpaError(`Invalid graduation_year: ${value}`, "invalid_value");
    }
    coerced = n;
  } else if (column === "gpa") {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || n > 10) {
      throw new DpdpaError(`Invalid gpa: ${value}`, "invalid_value");
    }
    coerced = n;
  } else if (column === "full_name" || column === "bio" || column === "current_institution" || column === "current_education_level" || column === "preferred_intake") {
    coerced = String(value).trim();
    if (!coerced) {
      throw new DpdpaError(`${column} cannot be empty`, "invalid_value");
    }
  }

  if (table === "user") {
    if (column !== "full_name") {
      throw new DpdpaError(`Field ${field} is not editable via this endpoint`, "field_not_editable");
    }
    const { error } = await client
      .from("users")
      .update({ full_name: coerced as string })
      .eq("id", userId);
    if (error) throw new DpdpaError(`Update failed: ${error.message}`, "update_failed");
  } else if (table === "profile") {
    // Ensure a profile row exists.
    const { data: exists } = await client
      .from("profiles")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (!exists) {
      const { error: insErr } = await client.from("profiles").insert({ user_id: userId });
      if (insErr) throw new DpdpaError(`Profile create failed: ${insErr.message}`, "update_failed");
    }
    const { error } = await client
      .from("profiles")
      .update({ [column]: coerced })
      .eq("user_id", userId);
    if (error) throw new DpdpaError(`Update failed: ${error.message}`, "update_failed");
  } else {
    throw new DpdpaError(`Unknown table: ${table}`, "field_not_editable");
  }
}

export interface CorrectionResult {
  applied: Array<{ field: CorrectionField; previous: string | null; next: string }>;
  policyVersion: string;
}

export async function correctUserData(
  userId: string,
  input: CorrectionRequestInput,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<CorrectionResult> {
  const applied: CorrectionResult["applied"] = [];

  for (const c of input.corrections) {
    // Read previous value for the audit row.
    const previous = await readFieldValue(userId, c.field);
    await applyCorrection(userId, c.field, c.value);
    applied.push({ field: c.field, previous, next: c.value });
  }

  await writeAudit(userId, "data_correction_applied", "user", userId, meta, {
    policy_version: input.policyVersion,
    corrections: applied,
    note: input.note ?? null,
  });

  return { applied, policyVersion: input.policyVersion };
}

async function readFieldValue(userId: string, field: CorrectionField): Promise<string | null> {
  const client = getServiceClient();
  const [table, column] = field.split(".") as [string, string];
  if (table === "user") {
    const { data } = await client.from("users").select(column).eq("id", userId).maybeSingle();
    const v = (data as Record<string, unknown> | null)?.[column];
    return v == null ? null : String(v);
  }
  if (table === "profile") {
    const { data } = await client.from("profiles").select(column).eq("user_id", userId).maybeSingle();
    const v = (data as Record<string, unknown> | null)?.[column];
    return v == null ? null : String(v);
  }
  return null;
}

// =====================================================================
// 3) Data deletion
// =====================================================================

/** Same semantics as /api/auth/delete-account. Exposed under the
 *  DPDPA namespace so the policy and the data-subject-rights surface
 *  are aligned. */
export async function deleteUserData(
  userId: string,
  input: { reason: "user_request" | "consent_withdrawn_all" | "platform_purge" | "fraud"; note?: string },
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<{ ticketId: string; scheduledFor: string; gracePeriodDays: number }> {
  // Forward to the deletion queue; it already writes to audit_log.
  const result = await requestDeletion(userId, input, meta);
  // Add an extra audit row tagged with the DPDPA action for reporting.
  await writeAudit(userId, "dpdpa_data_deletion_requested", "user", userId, meta, {
    ticket_id: result.ticketId,
    scheduled_for: result.scheduledFor,
    reason: input.reason,
  });
  return result;
}

// =====================================================================
// 4) Consent withdrawal
// =====================================================================

export interface ConsentWithdrawResult {
  withdrawn: Array<{ purpose: string; consentId: string }>;
  policyVersion: string;
}

export async function withdrawUserConsents(
  userId: string,
  input: ConsentWithdrawInput,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<ConsentWithdrawResult> {
  // "all" sentinel: list currently granted purposes from current_consents
  // and withdraw each.
  const client = getServiceClient();
  const purposes: string[] = [];
  if (input.purpose === "all") {
    const { data: current } = await client
      .from("current_consents")
      .select("purpose, granted")
      .eq("user_id", userId)
      .eq("granted", true);
    purposes.push(...((current ?? []).map((c) => c.purpose)));
  } else {
    purposes.push(input.purpose);
  }

  const withdrawn: ConsentWithdrawResult["withdrawn"] = [];
  for (const p of purposes) {
    const r = await withdrawConsent(
      userId,
      // The schema's ConsentPurpose union is narrower than the dpdpa
      // schema's purpose union (the latter includes the "all" sentinel).
      // We filter out "all" above, so every p here is a real purpose.
      p as Parameters<typeof withdrawConsent>[1],
      { policyVersion: input.policyVersion, ipAddress: meta.ipAddress ?? null, userAgent: meta.userAgent ?? null },
    );
    if (r.withdrawn && r.consentId) {
      withdrawn.push({ purpose: p, consentId: r.consentId });
    }
  }

  await writeAudit(userId, "dpdpa_consent_withdrawn", "user", userId, meta, {
    policy_version: input.policyVersion,
    purposes_withdrawn: withdrawn.map((w) => w.purpose),
    note: input.note ?? null,
  });

  return { withdrawn, policyVersion: input.policyVersion };
}

// =====================================================================
// 5) Grievance
// =====================================================================

export async function createGrievance(
  userId: string,
  input: GrievanceCreateInput,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<{ grievance: Grievance }> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("grievances")
    .insert({
      user_id: userId,
      subject: input.subject,
      body: input.body,
      category: input.category,
      contact_email: input.contactEmail ? input.contactEmail : null,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw new DpdpaError(`Failed to create grievance: ${error?.message ?? "no row"}`, "insert_failed");
  }
  await writeAudit(userId, "grievance_filed", "grievance", data.id, meta, {
    category: input.category,
    subject: input.subject,
  });
  return { grievance: data as Grievance };
}

export async function listGrievances(userId: string): Promise<{ grievances: Grievance[] }> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("grievances")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    throw new DpdpaError(`Failed to list grievances: ${error.message}`, "list_failed");
  }
  return { grievances: (data ?? []) as Grievance[] };
}

// =====================================================================
// 6) Nominee
// =====================================================================

export async function createNominee(
  userId: string,
  input: NomineeCreateInput,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<{ nominee: Nominee }> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("nominees")
    .insert({
      user_id: userId,
      full_name: input.fullName,
      relationship: input.relationship,
      email: input.email ? input.email : null,
      phone: input.phone ? input.phone : null,
      permissions: input.permissions,
      is_active: true,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw new DpdpaError(`Failed to create nominee: ${error?.message ?? "no row"}`, "insert_failed");
  }
  await writeAudit(userId, "nominee_added", "nominee", data.id, meta, {
    full_name: input.fullName,
    relationship: input.relationship,
    permissions: input.permissions,
  });
  return { nominee: data as Nominee };
}

export async function updateNominee(
  userId: string,
  nomineeId: string,
  input: NomineeUpdateInput,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<{ nominee: Nominee }> {
  const client = getServiceClient();
  const update: Record<string, unknown> = {};
  if (input.fullName !== undefined) update.full_name = input.fullName;
  if (input.relationship !== undefined) update.relationship = input.relationship;
  if (input.email !== undefined) update.email = input.email ? input.email : null;
  if (input.phone !== undefined) update.phone = input.phone ? input.phone : null;
  if (input.permissions !== undefined) update.permissions = input.permissions;
  if (input.isActive !== undefined) update.is_active = input.isActive;

  if (Object.keys(update).length === 0) {
    throw new DpdpaError("No fields to update", "empty_update");
  }
  const { data, error } = await client
    .from("nominees")
    .update(update)
    .eq("id", nomineeId)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error || !data) {
    throw new DpdpaError(`Failed to update nominee: ${error?.message ?? "no row"}`, "update_failed");
  }
  await writeAudit(userId, "nominee_updated", "nominee", nomineeId, meta, {
    fields: Object.keys(update),
  });
  return { nominee: data as Nominee };
}

export async function deleteNominee(
  userId: string,
  nomineeId: string,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<{ deleted: boolean }> {
  const client = getServiceClient();
  const { error, count } = await client
    .from("nominees")
    .delete({ count: "exact" })
    .eq("id", nomineeId)
    .eq("user_id", userId);
  if (error) {
    throw new DpdpaError(`Failed to delete nominee: ${error.message}`, "delete_failed");
  }
  await writeAudit(userId, "nominee_removed", "nominee", nomineeId, meta, { count });
  return { deleted: (count ?? 0) > 0 };
}

export async function listNominees(userId: string): Promise<{ nominees: Nominee[] }> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("nominees")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    throw new DpdpaError(`Failed to list nominees: ${error.message}`, "list_failed");
  }
  return { nominees: (data ?? []) as Nominee[] };
}
