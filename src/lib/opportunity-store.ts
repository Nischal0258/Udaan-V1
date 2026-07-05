/**
 * Opportunity + application persistence.
 *
 * Public reads are unauthenticated; writes are restricted to platform_admin
 * or university_admin roles (enforced by the API route, not the store).
 * Every write is mirrored to `audit_log`.
 *
 * Embeddings: the `opportunities.embedding` column (vector(768)) is
 * populated by the store via the LLM helper's `embedText` so the
 * opportunity becomes retrievable by the AI mentor in WP-11. If the
 * embedding call fails, the row is still written — embedding is best-
 * effort and re-tried in WP-11.
 *
 * Cost columns: the database uses `tuition_or_cost_inr` (the canonical
 * INR amount) plus the pair (`currency_native`, `cost_native`) which
 * hold the host country's currency code and the amount in that currency
 * for native-currency display. The Zod schema exposes a unified shape
 * (`costInr` + `currency`) and the store maps it onto the right columns.
 */
import { getServiceClient } from "@/lib/db";
import type { Opportunity, Application, ApplicationStatus, UserRole } from "@/lib/db.types";
import { embedText } from "@/lib/llm";
import { APPLICATION_STATUS_TRANSITIONS } from "@/lib/schemas/opportunity";
import type {
  CreateOpportunityInput,
  UpdateOpportunityInput,
  ListOpportunitiesQuery,
  CreateApplicationInput,
  UpdateApplicationInput,
} from "@/lib/schemas/opportunity";

export class OpportunityStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OpportunityStoreError";
  }
}

export class IllegalApplicationTransitionError extends Error {
  constructor(from: ApplicationStatus, to: ApplicationStatus) {
    super(`Illegal application status transition: ${from} -> ${to}`);
    this.name = "IllegalApplicationTransitionError";
  }
}

function canManageOpportunities(role: UserRole): boolean {
  return role === "platform_admin" || role === "university_admin";
}

// =====================================================================
// Embedding helper
// =====================================================================

async function buildEmbeddingText(input: CreateOpportunityInput | UpdateOpportunityInput): Promise<string> {
  const parts: string[] = [];
  if ("title" in input && input.title) parts.push(input.title);
  if ("type" in input && input.type) parts.push(`Type: ${input.type}`);
  if ("hostOrganization" in input && input.hostOrganization) parts.push(`Host: ${input.hostOrganization}`);
  if ("country" in input && input.country) parts.push(`Country: ${input.country}`);
  if ("city" in input && input.city) parts.push(`City: ${input.city}`);
  if ("program" in input && input.program) parts.push(`Program: ${input.program}`);
  if ("description" in input && input.description) parts.push(input.description);
  if ("eligibility" in input && input.eligibility) parts.push(`Eligibility: ${input.eligibility}`);
  if ("tags" in input && Array.isArray(input.tags)) parts.push(`Tags: ${(input.tags as string[]).join(", ")}`);
  return parts.filter(Boolean).join("\n");
}

async function tryEmbed(text: string): Promise<number[] | null> {
  if (!text.trim()) return null;
  try {
    return await embedText(text);
  } catch {
    return null;
  }
}

// =====================================================================
// Opportunities — list / get
// =====================================================================

export async function listOpportunities(query: ListOpportunitiesQuery): Promise<{
  data: Opportunity[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const client = getServiceClient();
  let q = client.from("opportunities").select("*", { count: "exact" });
  if (query.type) q = q.eq("type", query.type);
  if (query.country) q = q.eq("country", query.country);
  if (query.status) q = q.eq("status", query.status);
  if (query.hostUniversityId) q = q.eq("host_university_id", query.hostUniversityId);
  if (query.q) q = q.ilike("title", `%${query.q}%`);
  if (query.deadlineBefore) q = q.lte("deadline", query.deadlineBefore);

  switch (query.sort) {
    case "deadline_asc":
      q = q.order("deadline", { ascending: true, nullsFirst: false });
      break;
    case "deadline_desc":
      q = q.order("deadline", { ascending: false, nullsFirst: false });
      break;
    case "title_asc":
      q = q.order("title", { ascending: true });
      break;
    case "created_desc":
    default:
      q = q.order("created_at", { ascending: false });
  }
  const from = (query.page - 1) * query.pageSize;
  const to = from + query.pageSize - 1;
  q = q.range(from, to);
  const { data, error, count } = await q;
  if (error) {
    throw new OpportunityStoreError(`Failed to list opportunities: ${error.message}`);
  }
  return {
    data: (data ?? []) as Opportunity[],
    total: count ?? 0,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getOpportunityById(id: string): Promise<Opportunity | null> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("opportunities")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    throw new OpportunityStoreError(`Failed to load opportunity: ${error.message}`);
  }
  return (data as Opportunity | null) ?? null;
}

export async function getOpportunityBySlug(slug: string): Promise<Opportunity | null> {
  // Slug is a derived human-friendly identifier; we don't store it in
  // the schema. For v1 we expose opportunities by id only on the public
  // detail page. This helper is reserved for WP-8 polish and reserved
  // for a future migration that adds a `slug` column.
  void slug;
  return null;
}

// =====================================================================
// Opportunities — write
// =====================================================================

export interface WriteContext {
  actor: { id: string; role: UserRole };
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function createOpportunity(
  ctx: WriteContext,
  input: CreateOpportunityInput,
): Promise<Opportunity> {
  if (!canManageOpportunities(ctx.actor.role)) {
    throw new OpportunityStoreError("Insufficient role to create an opportunity");
  }
  const client = getServiceClient();
  const text = await buildEmbeddingText(input);
  const embedding = await tryEmbed(text);
  const insertRow: Record<string, unknown> = {
    title: input.title,
    type: input.type,
    host_organization: input.hostOrganization,
    host_university_id: input.hostUniversityId ?? null,
    country: input.country,
    city: input.city ?? null,
    program: input.program ?? null,
    deadline: input.deadline ?? null,
    tuition_or_cost_inr: input.costInr ?? null,
    currency_native: input.currency,
    cost_native: input.costInr ?? null,
    eligibility: input.eligibility ?? null,
    language_requirements: input.languageRequirements ?? null,
    application_url: input.applicationUrl || null,
    tags: input.tags,
    status: input.status,
    description: input.description ?? "",
    short_summary: input.shortSummary ?? null,
    published_at: input.status === "published" ? new Date().toISOString() : null,
  };
  if (embedding) insertRow.embedding = embedding;
  const { data, error } = await client
    .from("opportunities")
    .insert(insertRow)
    .select("*")
    .single();
  if (error || !data) {
    throw new OpportunityStoreError(
      `Failed to create opportunity: ${error?.message ?? "no row returned"}`,
    );
  }
  await writeAudit(ctx, "opportunity_created", "opportunity", data.id, {
    type: data.type,
    country: data.country,
  });
  return data as Opportunity;
}

export async function updateOpportunity(
  ctx: WriteContext,
  id: string,
  input: UpdateOpportunityInput,
): Promise<Opportunity> {
  if (!canManageOpportunities(ctx.actor.role)) {
    throw new OpportunityStoreError("Insufficient role to update an opportunity");
  }
  const client = getServiceClient();
  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.type !== undefined) patch.type = input.type;
  if (input.hostOrganization !== undefined) patch.host_organization = input.hostOrganization;
  if (input.hostUniversityId !== undefined) patch.host_university_id = input.hostUniversityId;
  if (input.country !== undefined) patch.country = input.country;
  if (input.city !== undefined) patch.city = input.city;
  if (input.program !== undefined) patch.program = input.program;
  if (input.deadline !== undefined) patch.deadline = input.deadline;
  if (input.costInr !== undefined) {
    patch.tuition_or_cost_inr = input.costInr;
    patch.cost_native = input.costInr;
  }
  if (input.currency !== undefined) patch.currency_native = input.currency;
  if (input.eligibility !== undefined) patch.eligibility = input.eligibility;
  if (input.languageRequirements !== undefined)
    patch.language_requirements = input.languageRequirements;
  if (input.applicationUrl !== undefined) patch.application_url = input.applicationUrl || null;
  if (input.tags !== undefined) patch.tags = input.tags;
  if (input.status !== undefined) {
    patch.status = input.status;
    if (input.status === "published") {
      patch.published_at = new Date().toISOString();
    }
  }
  if (input.description !== undefined) patch.description = input.description;
  if (input.shortSummary !== undefined) patch.short_summary = input.shortSummary;

  // Re-embed if any text-bearing field changed.
  const textFields = [
    "title",
    "description",
    "shortSummary",
    "eligibility",
    "program",
    "tags",
    "hostOrganization",
    "country",
    "city",
    "type",
  ];
  if (textFields.some((f) => (input as Record<string, unknown>)[f] !== undefined)) {
    const text = await buildEmbeddingText(input);
    const embedding = await tryEmbed(text);
    if (embedding) patch.embedding = embedding;
  }

  const { data, error } = await client
    .from("opportunities")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error || !data) {
    throw new OpportunityStoreError(
      `Failed to update opportunity: ${error?.message ?? "no row returned"}`,
    );
  }
  await writeAudit(ctx, "opportunity_updated", "opportunity", id, {
    changed_fields: Object.keys(patch),
  });
  return data as Opportunity;
}

export async function deleteOpportunity(ctx: WriteContext, id: string): Promise<void> {
  if (ctx.actor.role !== "platform_admin") {
    throw new OpportunityStoreError("Only platform_admin can delete an opportunity");
  }
  const client = getServiceClient();
  const { error } = await client.from("opportunities").delete().eq("id", id);
  if (error) {
    throw new OpportunityStoreError(`Failed to delete opportunity: ${error.message}`);
  }
  await writeAudit(ctx, "opportunity_deleted", "opportunity", id, {});
}

// =====================================================================
// Applications
// =====================================================================

export async function createApplication(
  ctx: WriteContext,
  studentId: string,
  input: CreateApplicationInput,
): Promise<Application> {
  const client = getServiceClient();
  // Verify the opportunity exists.
  const opp = await getOpportunityById(input.opportunityId);
  if (!opp) throw new OpportunityStoreError("Opportunity not found");

  // Idempotent: if a row already exists for (student, opportunity), return it.
  const { data: existing, error: existingErr } = await client
    .from("applications")
    .select("*")
    .eq("student_id", studentId)
    .eq("opportunity_id", input.opportunityId)
    .maybeSingle();
  if (existingErr) {
    throw new OpportunityStoreError(`Failed to check existing application: ${existingErr.message}`);
  }
  if (existing) {
    return existing as Application;
  }
  const { data, error } = await client
    .from("applications")
    .insert({
      student_id: studentId,
      opportunity_id: input.opportunityId,
      status: input.status,
      notes: input.notes ?? null,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw new OpportunityStoreError(
      `Failed to create application: ${error?.message ?? "no row returned"}`,
    );
  }
  await writeAudit(ctx, "application_created", "application", data.id, {
    opportunity_id: data.opportunity_id,
    status: data.status,
  });
  return data as Application;
}

export async function updateApplication(
  ctx: WriteContext,
  studentId: string,
  applicationId: string,
  input: UpdateApplicationInput,
): Promise<Application> {
  const client = getServiceClient();
  const { data: existing, error: existingErr } = await client
    .from("applications")
    .select("*")
    .eq("id", applicationId)
    .eq("student_id", studentId)
    .maybeSingle();
  if (existingErr) {
    throw new OpportunityStoreError(`Failed to load application: ${existingErr.message}`);
  }
  if (!existing) {
    throw new OpportunityStoreError("Application not found");
  }
  const patch: Record<string, unknown> = {};
  if (input.status !== undefined) {
    const currentStatus = existing.status as ApplicationStatus;
    const allowed = APPLICATION_STATUS_TRANSITIONS[currentStatus] ?? [];
    if (!allowed.includes(input.status)) {
      throw new IllegalApplicationTransitionError(currentStatus, input.status);
    }
    patch.status = input.status;
  }
  if (input.notes !== undefined) patch.notes = input.notes;
  if (Object.keys(patch).length === 0) {
    return existing as Application;
  }
  const { data, error } = await client
    .from("applications")
    .update(patch)
    .eq("id", applicationId)
    .select("*")
    .single();
  if (error || !data) {
    throw new OpportunityStoreError(
      `Failed to update application: ${error?.message ?? "no row returned"}`,
    );
  }
  await writeAudit(ctx, "application_updated", "application", applicationId, {
    changed_fields: Object.keys(patch),
    from_status: existing.status,
    to_status: data.status,
  });
  return data as Application;
}

export async function listApplicationsForStudent(studentId: string): Promise<Application[]> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("applications")
    .select("*")
    .eq("student_id", studentId)
    .order("updated_at", { ascending: false });
  if (error) {
    throw new OpportunityStoreError(`Failed to list applications: ${error.message}`);
  }
  return (data ?? []) as Application[];
}

export async function deleteApplication(
  ctx: WriteContext,
  studentId: string,
  applicationId: string,
): Promise<void> {
  const client = getServiceClient();
  const { error } = await client
    .from("applications")
    .delete()
    .eq("id", applicationId)
    .eq("student_id", studentId);
  if (error) {
    throw new OpportunityStoreError(`Failed to delete application: ${error.message}`);
  }
  await writeAudit(ctx, "application_deleted", "application", applicationId, {});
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
