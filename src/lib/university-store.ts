/**
 * University + partnership persistence layer.
 *
 * Public reads are unauthenticated; writes are restricted to platform_admin
 * or university_admin roles (enforced by the API route, not the store).
 * Every write is mirrored to `audit_log` with the actor's id, IP, and UA.
 */
import { getServiceClient } from "@/lib/db";
import type { University, Partnership, UserRole } from "@/lib/db.types";
import type {
  CreateUniversityInput,
  UpdateUniversityInput,
  CreatePartnershipInput,
  UpdatePartnershipInput,
  ListUniversitiesQuery,
} from "@/lib/schemas/university";

export class UniversityStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UniversityStoreError";
  }
}

/**
 * Authorization helper. Only platform_admin and university_admin may
 * write to universities or partnerships. Students may only read.
 */
function canManageUniversities(role: UserRole): boolean {
  return role === "platform_admin" || role === "university_admin";
}

// =====================================================================
// Universities
// =====================================================================

export async function listUniversities(query: ListUniversitiesQuery): Promise<{
  data: University[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const client = getServiceClient();
  let q = client.from("universities").select("*", { count: "exact" });
  if (query.country) q = q.eq("country", query.country);
  if (query.status) q = q.eq("status", query.status);
  if (query.q) q = q.ilike("name", `%${query.q}%`);
  const from = (query.page - 1) * query.pageSize;
  const to = from + query.pageSize - 1;
  q = q.range(from, to).order("name", { ascending: true });
  const { data, error, count } = await q;
  if (error) {
    throw new UniversityStoreError(`Failed to list universities: ${error.message}`);
  }
  return {
    data: (data ?? []) as University[],
    total: count ?? 0,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getUniversityBySlug(slug: string): Promise<University | null> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("universities")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) {
    throw new UniversityStoreError(`Failed to load university: ${error.message}`);
  }
  return (data as University | null) ?? null;
}

export interface WriteContext {
  actor: { id: string; role: UserRole };
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function createUniversity(
  ctx: WriteContext,
  input: CreateUniversityInput,
): Promise<University> {
  if (!canManageUniversities(ctx.actor.role)) {
    throw new UniversityStoreError("Insufficient role to create a university");
  }
  const client = getServiceClient();
  const { data, error } = await client
    .from("universities")
    .insert({
      name: input.name,
      slug: input.slug,
      country: input.country,
      city: input.city ?? null,
      website: input.website || null,
      logo_url: input.logoUrl || null,
      description: input.description ?? null,
      founded_year: input.foundedYear ?? null,
      ranking_global: input.rankingGlobal ?? null,
      status: input.status,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw new UniversityStoreError(
      `Failed to create university: ${error?.message ?? "no row returned"}`,
    );
  }
  await writeAudit(ctx, "university_created", "university", data.id, {
    slug: data.slug,
    name: data.name,
    country: data.country,
  });
  return data as University;
}

export async function updateUniversity(
  ctx: WriteContext,
  id: string,
  input: UpdateUniversityInput,
): Promise<University> {
  if (!canManageUniversities(ctx.actor.role)) {
    throw new UniversityStoreError("Insufficient role to update a university");
  }
  const client = getServiceClient();
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.slug !== undefined) patch.slug = input.slug;
  if (input.country !== undefined) patch.country = input.country;
  if (input.city !== undefined) patch.city = input.city;
  if (input.website !== undefined) patch.website = input.website || null;
  if (input.logoUrl !== undefined) patch.logo_url = input.logoUrl || null;
  if (input.description !== undefined) patch.description = input.description;
  if (input.foundedYear !== undefined) patch.founded_year = input.foundedYear;
  if (input.rankingGlobal !== undefined) patch.ranking_global = input.rankingGlobal;
  if (input.status !== undefined) patch.status = input.status;

  const { data, error } = await client
    .from("universities")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error || !data) {
    throw new UniversityStoreError(
      `Failed to update university: ${error?.message ?? "no row returned"}`,
    );
  }
  await writeAudit(ctx, "university_updated", "university", id, {
    changed_fields: Object.keys(patch),
  });
  return data as University;
}

export async function deleteUniversity(ctx: WriteContext, id: string): Promise<void> {
  if (ctx.actor.role !== "platform_admin") {
    throw new UniversityStoreError("Only platform_admin can delete a university");
  }
  const client = getServiceClient();
  const { error } = await client.from("universities").delete().eq("id", id);
  if (error) {
    throw new UniversityStoreError(`Failed to delete university: ${error.message}`);
  }
  await writeAudit(ctx, "university_deleted", "university", id, {});
}

// =====================================================================
// Partnerships
// =====================================================================

export async function listPartnershipsForUniversity(universityId: string): Promise<Partnership[]> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("partnerships")
    .select("*")
    .eq("university_id", universityId)
    .order("partnership_since", { ascending: false });
  if (error) {
    throw new UniversityStoreError(`Failed to list partnerships: ${error.message}`);
  }
  return (data ?? []) as Partnership[];
}

export async function createPartnership(
  ctx: WriteContext,
  input: CreatePartnershipInput,
): Promise<Partnership> {
  if (!canManageUniversities(ctx.actor.role)) {
    throw new UniversityStoreError("Insufficient role to update a partnership");
  }
  const client = getServiceClient();
  const { data, error } = await client
    .from("partnerships")
    .insert({
      university_id: input.universityId,
      partnership_type: input.partnershipType,
      partnership_since: input.partnershipSince,
      partnership_until: input.partnershipUntil ?? null,
      document_url: input.documentUrl || null,
      notes: input.notes ?? null,
      status: input.status,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw new UniversityStoreError(
      `Failed to create partnership: ${error?.message ?? "no row returned"}`,
    );
  }
  await writeAudit(ctx, "partnership_created", "partnership", data.id, {
    university_id: data.university_id,
    type: data.partnership_type,
  });
  return data as Partnership;
}

export async function updatePartnership(
  ctx: WriteContext,
  id: string,
  input: UpdatePartnershipInput,
): Promise<Partnership> {
  if (!canManageUniversities(ctx.actor.role)) {
    throw new UniversityStoreError("Insufficient role to update a partnership");
  }
  const client = getServiceClient();
  const patch: Record<string, unknown> = {};
  if (input.partnershipType !== undefined) patch.partnership_type = input.partnershipType;
  if (input.partnershipSince !== undefined) patch.partnership_since = input.partnershipSince;
  if (input.partnershipUntil !== undefined) patch.partnership_until = input.partnershipUntil;
  if (input.documentUrl !== undefined) patch.document_url = input.documentUrl || null;
  if (input.notes !== undefined) patch.notes = input.notes;
  if (input.status !== undefined) patch.status = input.status;

  const { data, error } = await client
    .from("partnerships")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error || !data) {
    throw new UniversityStoreError(
      `Failed to update partnership: ${error?.message ?? "no row returned"}`,
    );
  }
  await writeAudit(ctx, "partnership_updated", "partnership", id, {
    changed_fields: Object.keys(patch),
  });
  return data as Partnership;
}

export async function deletePartnership(ctx: WriteContext, id: string): Promise<void> {
  if (ctx.actor.role !== "platform_admin") {
    throw new UniversityStoreError("Only platform_admin can delete a partnership");
  }
  const client = getServiceClient();
  const { error } = await client.from("partnerships").delete().eq("id", id);
  if (error) {
    throw new UniversityStoreError(`Failed to delete partnership: ${error.message}`);
  }
  await writeAudit(ctx, "partnership_deleted", "partnership", id, {});
}

// =====================================================================
// Helpers
// =====================================================================

async function writeAudit(
  ctx: WriteContext,
  action: string,
  resourceType: string,
  resourceId: string,
  metadata: Record<string, unknown>,
) {
  const client = getServiceClient();
  await client.from("audit_log").insert({
    user_id: ctx.actor.id,
    action,
    resource_type: resourceType,
    resource_id: resourceId,
    ip_address: ctx.ipAddress ?? null,
    user_agent: ctx.userAgent ?? null,
    metadata,
  });
}
