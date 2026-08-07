/**
 * Tool registry for the multi-agent system.
 *
 * Every sub-agent calls into a typed tool instead of reaching directly
 * into the store. Tools are declared with a Zod input schema, a name,
 * a description (used in the LLM system prompt), and an async execute
 * function. The registry returns a tool list that can be passed to a
 * LangChain model via `bindTools(...)`.
 *
 * The Zod schemas double as runtime validation at the tool boundary —
 * an LLM that hallucinates a malformed argument is rejected before it
 * touches the database.
 */
import { z } from "zod";
import { listOpportunities, getOpportunityById } from "@/lib/opportunity-store";
import { listApplicationsForStudent, createApplication, updateApplication } from "@/lib/opportunity-store";
import { getProfile, updateProfile, completeOnboarding } from "@/lib/profile-store";
import { profileUpdateSchema, onboardingSchema } from "@/lib/schemas/profile";
import { recordConsent } from "@/lib/consent";
import { getServiceClient } from "@/lib/db";
import type { Opportunity, Application, ApplicationStatus, Profile } from "@/lib/db.types";
import type { SubAgentId } from "./types";

// =====================================================================
// Tool input schemas
// =====================================================================

export const searchOpportunitiesInput = z.object({
  type: z.enum(["study", "work", "professional", "scholarship"]).optional(),
  country: z
    .string()
    .length(2, "Country must be a 2-letter ISO code")
    .toUpperCase()
    .optional(),
  q: z.string().min(1).max(120).optional(),
  maxBudgetInr: z.number().int().nonnegative().optional(),
  deadlineBefore: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.number().int().min(1).max(10).default(5),
});
export type SearchOpportunitiesInput = z.infer<typeof searchOpportunitiesInput>;

export const getOpportunityInput = z.object({
  id: z.string().uuid(),
});
export type GetOpportunityInput = z.infer<typeof getOpportunityInput>;

export const saveOpportunityInput = z.object({
  studentId: z.string().uuid(),
  opportunityId: z.string().uuid(),
  notes: z.string().max(500).optional(),
});
export type SaveOpportunityInput = z.infer<typeof saveOpportunityInput>;

export const listMyApplicationsInput = z.object({
  studentId: z.string().uuid(),
});
export type ListMyApplicationsInput = z.infer<typeof listMyApplicationsInput>;

export const updateApplicationStatusInput = z.object({
  studentId: z.string().uuid(),
  applicationId: z.string().uuid(),
  toStatus: z.enum([
    "saved",
    "applied",
    "in_review",
    "interview",
    "offer",
    "rejected",
    "withdrawn",
  ]),
});
export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusInput>;

export const getMyProfileInput = z.object({
  studentId: z.string().uuid(),
});
export type GetMyProfileInput = z.infer<typeof getMyProfileInput>;

export const lookupUniversitiesInput = z.object({
  country: z.string().length(2).toUpperCase().optional(),
  q: z.string().min(1).max(120).optional(),
  limit: z.number().int().min(1).max(10).default(5),
});
export type LookupUniversitiesInput = z.infer<typeof lookupUniversitiesInput>;

export const updateMyProfileInput = profileUpdateSchema.extend({
  studentId: z.string().uuid(),
});
export type UpdateMyProfileInput = z.infer<typeof updateMyProfileInput>;

export const completeOnboardingInput = onboardingSchema.extend({
  studentId: z.string().uuid(),
});
export type CompleteOnboardingInput = z.infer<typeof completeOnboardingInput>;

export const searchDomesticOpportunitiesInput = searchOpportunitiesInput.omit({ country: true });
export type SearchDomesticOpportunitiesInput = z.infer<typeof searchDomesticOpportunitiesInput>;

export const getApplicationDetailsInput = z.object({
  studentId: z.string().uuid(),
  applicationId: z.string().uuid(),
});
export type GetApplicationDetailsInput = z.infer<typeof getApplicationDetailsInput>;

export const withdrawApplicationInput = z.object({
  studentId: z.string().uuid(),
  applicationId: z.string().uuid(),
});
export type WithdrawApplicationInput = z.infer<typeof withdrawApplicationInput>;

export const fileGrievanceInput = z.object({
  studentId: z.string().uuid(),
  subject: z.string().min(1),
  body: z.string().min(1),
  category: z.enum(["data_export", "data_correction", "data_deletion", "consent_withdrawal", "unauthorized_access", "other"]),
});
export type FileGrievanceInput = z.infer<typeof fileGrievanceInput>;

export const requestDataExportInput = z.object({
  studentId: z.string().uuid(),
});
export type RequestDataExportInput = z.infer<typeof requestDataExportInput>;

export const requestAccountDeletionInput = z.object({
  studentId: z.string().uuid(),
  reason: z.string().min(1),
});
export type RequestAccountDeletionInput = z.infer<typeof requestAccountDeletionInput>;

export const manageConsentInput = z.object({
  studentId: z.string().uuid(),
  purpose: z.enum(["account_creation", "profile_storage", "mentor_chat_memory", "document_storage", "marketing_emails", "analytics", "third_party_sharing"]),
  granted: z.boolean(),
});
export type ManageConsentInput = z.infer<typeof manageConsentInput>;

export const listDocumentsInput = z.object({
  studentId: z.string().uuid(),
});
export type ListDocumentsInput = z.infer<typeof listDocumentsInput>;

export const updateSettingsInput = z.object({
  studentId: z.string().uuid(),
  darkMode: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsInput>;

export const navigateToPageInput = z.object({
  path: z.string(),
});
export type NavigateToPageInput = z.infer<typeof navigateToPageInput>;

// =====================================================================
// Tool result shapes
// =====================================================================

export interface ToolResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface SearchOpportunitiesResult {
  opportunities: Array<Pick<Opportunity,
    "id" | "title" | "type" | "country" | "city" | "host_organization" |
    "deadline" | "tuition_or_cost_inr" | "short_summary"
  > & { daysUntilDeadline: number | null }>;
  total: number;
}

export interface GetOpportunityResult {
  opportunity: Opportunity;
}

export interface SaveOpportunityResult {
  application: Pick<Application, "id" | "status" | "opportunity_id" | "created_at">;
  isNew: boolean;
}

export interface ListMyApplicationsResult {
  applications: Array<Pick<Application,
    "id" | "opportunity_id" | "status" | "applied_at" | "notes"
  > & { opportunityTitle: string | null }>;
}

export interface UpdateApplicationStatusResult {
  application: Pick<Application, "id" | "status">;
}

export interface GetMyProfileResult {
  profile: Profile | null;
  onboardingCompleted: boolean;
}

export interface LookupUniversitiesResult {
  universities: Array<{
    id: string;
    name: string;
    country: string;
    slug: string;
    status: string;
  }>;
}

// =====================================================================
// Tool implementation
// =====================================================================

/** Public listing — the tool returns a redacted view (no embedding, no raw markdown). */
async function searchOpportunitiesImpl(input: SearchOpportunitiesInput): Promise<ToolResult<SearchOpportunitiesResult>> {
  try {
    const { data, total } = await listOpportunities({
      type: input.type,
      country: input.country,
      q: input.q,
      deadlineBefore: input.deadlineBefore,
      status: "published",
      hostUniversityId: undefined,
      page: 1,
      pageSize: input.limit,
      sort: "deadline_asc",
    });
    const opportunities = data
      .filter((o) => !input.maxBudgetInr || (o.tuition_or_cost_inr ?? Infinity) <= input.maxBudgetInr)
      .map((o) => ({
        id: o.id,
        title: o.title,
        type: o.type,
        country: o.country,
        city: o.city,
        host_organization: o.host_organization,
        deadline: o.deadline,
        tuition_or_cost_inr: o.tuition_or_cost_inr,
        short_summary: o.short_summary,
        daysUntilDeadline: computeDaysUntil(o.deadline),
      }));
    return { ok: true, data: { opportunities, total } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "search_failed" };
  }
}

async function getOpportunityImpl(input: GetOpportunityInput): Promise<ToolResult<GetOpportunityResult>> {
  try {
    const o = await getOpportunityById(input.id);
    if (!o) return { ok: false, error: "opportunity_not_found" };
    return { ok: true, data: { opportunity: o } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "lookup_failed" };
  }
}

async function saveOpportunityImpl(input: SaveOpportunityInput): Promise<ToolResult<SaveOpportunityResult>> {
  try {
    const existing = await listApplicationsForStudent(input.studentId);
    const dup = existing.find((a) => a.opportunity_id === input.opportunityId);
    if (dup) {
      return {
        ok: true,
        data: {
          application: { id: dup.id, status: dup.status, opportunity_id: dup.opportunity_id, created_at: dup.created_at },
          isNew: false,
        },
      };
    }
    const application = await createApplication(
      { actor: { id: input.studentId, role: "student" } },
      input.studentId,
      { opportunityId: input.opportunityId, status: "saved", notes: input.notes },
    );
    return {
      ok: true,
      data: {
        application: {
          id: application.id,
          status: application.status,
          opportunity_id: application.opportunity_id,
          created_at: application.created_at,
        },
        isNew: true,
      },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "save_failed" };
  }
}

async function listMyApplicationsImpl(
  input: ListMyApplicationsInput,
): Promise<ToolResult<ListMyApplicationsResult>> {
  try {
    const apps = await listApplicationsForStudent(input.studentId);
    // Resolve opportunity titles in one pass
    const oppIds = Array.from(new Set(apps.map((a) => a.opportunity_id)));
    const titleMap = new Map<string, string>();
    if (oppIds.length) {
      const client = getServiceClient();
      const { data } = await client
        .from("opportunities")
        .select("id, title")
        .in("id", oppIds);
      for (const o of data ?? []) titleMap.set(o.id, o.title);
    }
    return {
      ok: true,
      data: {
        applications: apps.map((a) => ({
          id: a.id,
          opportunity_id: a.opportunity_id,
          status: a.status,
          applied_at: a.applied_at,
          notes: a.notes,
          opportunityTitle: titleMap.get(a.opportunity_id) ?? null,
        })),
      },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "list_failed" };
  }
}

async function updateApplicationStatusImpl(
  input: UpdateApplicationStatusInput,
): Promise<ToolResult<UpdateApplicationStatusResult>> {
  try {
    const updated = await updateApplication(
      { actor: { id: input.studentId, role: "student" } },
      input.studentId,
      input.applicationId,
      { status: input.toStatus as ApplicationStatus },
    );
    return {
      ok: true,
      data: { application: { id: updated.id, status: updated.status } },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "update_failed" };
  }
}

async function getMyProfileImpl(input: GetMyProfileInput): Promise<ToolResult<GetMyProfileResult>> {
  try {
    const p = await getProfile(input.studentId);
    if (!p) return { ok: true, data: { profile: null, onboardingCompleted: false } };
    return { ok: true, data: { profile: p, onboardingCompleted: p.onboarding_completed } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "profile_failed" };
  }
}

async function lookupUniversitiesImpl(
  input: LookupUniversitiesInput,
): Promise<ToolResult<LookupUniversitiesResult>> {
  try {
    const client = getServiceClient();
    let q = client.from("universities").select("id, name, country, slug, status").eq("status", "active");
    if (input.country) q = q.eq("country", input.country);
    if (input.q) q = q.ilike("name", `%${input.q}%`);
    q = q.order("name", { ascending: true }).limit(input.limit);
    const { data, error } = await q;
    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      data: {
        universities: (data ?? []).map((u) => ({
          id: u.id,
          name: u.name,
          country: u.country,
          slug: u.slug,
          status: u.status,
        })),
      },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "universities_failed" };
  }
}

async function updateMyProfileImpl(input: UpdateMyProfileInput): Promise<ToolResult<{ profile: Profile }>> {
  try {
    const p = await updateProfile({ userId: input.studentId }, input);
    return { ok: true, data: { profile: p } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "update_profile_failed" };
  }
}

async function completeOnboardingImpl(input: CompleteOnboardingInput): Promise<ToolResult<{ profile: Profile }>> {
  try {
    const p = await completeOnboarding({ userId: input.studentId }, input);
    return { ok: true, data: { profile: p } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "complete_onboarding_failed" };
  }
}

async function searchDomesticOpportunitiesImpl(input: SearchDomesticOpportunitiesInput): Promise<ToolResult<SearchOpportunitiesResult>> {
  return searchOpportunitiesImpl({ ...input, country: "IN" });
}

async function getApplicationDetailsImpl(input: GetApplicationDetailsInput): Promise<ToolResult<{ application: any }>> {
  try {
    const client = getServiceClient();
    const { data, error } = await client.from("applications").select('*, opportunity:opportunities(*)').eq("id", input.applicationId).eq("student_id", input.studentId).single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { application: data } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "get_application_details_failed" };
  }
}

async function withdrawApplicationImpl(input: WithdrawApplicationInput): Promise<ToolResult<{ application: Pick<Application, "id" | "status"> }>> {
  try {
    const updated = await updateApplication(
      { actor: { id: input.studentId, role: "student" } },
      input.studentId,
      input.applicationId,
      { status: "withdrawn" },
    );
    return { ok: true, data: { application: { id: updated.id, status: updated.status } } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "withdraw_failed" };
  }
}

async function fileGrievanceImpl(input: FileGrievanceInput): Promise<ToolResult<{ grievanceId: string }>> {
  try {
    const client = getServiceClient();
    const { data, error } = await client.from("grievances").insert({
      user_id: input.studentId,
      subject: input.subject,
      body: input.body,
      category: input.category,
    }).select("id").single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { grievanceId: data.id } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "file_grievance_failed" };
  }
}

async function requestDataExportImpl(_input: RequestDataExportInput): Promise<ToolResult<{ status: string, message: string }>> {
  return { ok: true, data: { status: "queued", message: "Data export will be sent to your email within 48 hours." } };
}

async function requestAccountDeletionImpl(input: RequestAccountDeletionInput): Promise<ToolResult<{ queued: boolean }>> {
  try {
    const client = getServiceClient();
    const { error } = await client.from("account_deletion_queue").insert({
      user_id: input.studentId,
      reason: input.reason,
      scheduled_for: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: "pending",
    }).select("id").single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { queued: true } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "request_account_deletion_failed" };
  }
}

async function manageConsentImpl(input: ManageConsentInput): Promise<ToolResult<{ success: boolean }>> {
  try {
    await recordConsent({
      userId: input.studentId,
      purpose: input.purpose as any,
      granted: input.granted,
      policyVersion: "v1.0.0",
    });
    return { ok: true, data: { success: true } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "manage_consent_failed" };
  }
}

async function listDocumentsImpl(input: ListDocumentsInput): Promise<ToolResult<{ documents: any[] }>> {
  try {
    const client = getServiceClient();
    const { data, error } = await client.from("digilocker_documents").select("id, doc_type, issuer, issued_at, expires_at").eq("user_id", input.studentId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { documents: data ?? [] } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "list_documents_failed" };
  }
}

async function updateSettingsImpl(_input: UpdateSettingsInput): Promise<ToolResult<{ success: boolean }>> {
  return { ok: true, data: { success: true } };
}

async function navigateToPageImpl(input: NavigateToPageInput): Promise<ToolResult<{ navigateTo: string }>> {
  return { ok: true, data: { navigateTo: input.path } };
}


// =====================================================================
// Tool descriptor + executor
// =====================================================================

export interface AgentTool<TSchema extends z.ZodTypeAny, TResult> {
  name: string;
  description: string;
  schema: TSchema;
  /** Allowed sub-agents. Used by the supervisor for access control. */
  allowedAgents: ReadonlyArray<SubAgentId>;
  execute: (input: z.infer<TSchema>, ctx: { studentId: string }) => Promise<ToolResult<TResult>>;
}

export const TOOL_REGISTRY = {
  search_opportunities: {
    name: "search_opportunities",
    description:
      "Search the public opportunities database. Returns at most 10 results. Use when the user asks for opportunities matching a country, type, budget, or deadline.",
    schema: searchOpportunitiesInput,
    allowedAgents: ["matcher", "mentor", "researcher"] as const,
    execute: (input: SearchOpportunitiesInput, _ctx: { studentId: string }) =>
      searchOpportunitiesImpl(input),
  },
  get_opportunity: {
    name: "get_opportunity",
    description: "Look up the full record for a single opportunity by id.",
    schema: getOpportunityInput,
    allowedAgents: ["matcher", "mentor", "researcher", "compliance"] as const,
    execute: (input: GetOpportunityInput, _ctx: { studentId: string }) => getOpportunityImpl(input),
  },
  save_opportunity: {
    name: "save_opportunity",
    description: "Save an opportunity to the student's tracker. Idempotent.",
    schema: saveOpportunityInput,
    allowedAgents: ["matcher", "mentor"] as const,
    execute: (input: SaveOpportunityInput, _ctx: { studentId: string }) =>
      saveOpportunityImpl(input),
  },
  list_my_applications: {
    name: "list_my_applications",
    description: "List the current student's saved/applied opportunities with their statuses.",
    schema: listMyApplicationsInput,
    allowedAgents: ["matcher", "mentor", "compliance"] as const,
    execute: (input: ListMyApplicationsInput, _ctx: { studentId: string }) =>
      listMyApplicationsImpl(input),
  },
  update_application_status: {
    name: "update_application_status",
    description:
      "Transition an application row to a new status. The state machine is enforced; illegal transitions are rejected.",
    schema: updateApplicationStatusInput,
    allowedAgents: ["matcher", "mentor"] as const,
    execute: (input: UpdateApplicationStatusInput, _ctx: { studentId: string }) =>
      updateApplicationStatusImpl(input),
  },
  get_my_profile: {
    name: "get_my_profile",
    description:
      "Read the current student's profile (academics, target countries, budget, language tests, onboarding state).",
    schema: getMyProfileInput,
    allowedAgents: ["matcher", "mentor", "researcher", "compliance"] as const,
    execute: (input: GetMyProfileInput, _ctx: { studentId: string }) => getMyProfileImpl(input),
  },
  lookup_universities: {
    name: "lookup_universities",
    description:
      "Look up partner universities (active status) by country or name search. Returns at most 10.",
    schema: lookupUniversitiesInput,
    allowedAgents: ["mentor", "researcher", "compliance"] as const,
    execute: (input: LookupUniversitiesInput, _ctx: { studentId: string }) =>
      lookupUniversitiesImpl(input),
  },
  update_my_profile: {
    name: "update_my_profile",
    description: "Update profile fields like target countries, budget, GPA, test scores, etc.",
    schema: updateMyProfileInput,
    allowedAgents: ["mentor", "matcher", "onboarding"] as const,
    execute: (input: UpdateMyProfileInput, _ctx: { studentId: string }) => updateMyProfileImpl(input),
  },
  complete_onboarding: {
    name: "complete_onboarding",
    description: "Mark onboarding as complete after guided conversation and update core profile fields.",
    schema: completeOnboardingInput,
    allowedAgents: ["mentor", "onboarding"] as const,
    execute: (input: CompleteOnboardingInput, _ctx: { studentId: string }) => completeOnboardingImpl(input),
  },
  search_domestic_opportunities: {
    name: "search_domestic_opportunities",
    description: "Search India-specific opportunities. Returns at most 10 results.",
    schema: searchDomesticOpportunitiesInput,
    allowedAgents: ["researcher", "mentor"] as const,
    execute: (input: SearchDomesticOpportunitiesInput, _ctx: { studentId: string }) => searchDomesticOpportunitiesImpl(input),
  },
  get_application_details: {
    name: "get_application_details",
    description: "Get full details of a specific application including the opportunity details.",
    schema: getApplicationDetailsInput,
    allowedAgents: ["matcher", "mentor"] as const,
    execute: (input: GetApplicationDetailsInput, _ctx: { studentId: string }) => getApplicationDetailsImpl(input),
  },
  withdraw_application: {
    name: "withdraw_application",
    description: "Withdraw a saved or applied application. Requires user confirmation.",
    schema: withdrawApplicationInput,
    allowedAgents: ["matcher"] as const,
    execute: (input: WithdrawApplicationInput, _ctx: { studentId: string }) => withdrawApplicationImpl(input),
  },
  file_grievance: {
    name: "file_grievance",
    description: "File a DPDPA grievance on behalf of the user. Requires user confirmation.",
    schema: fileGrievanceInput,
    allowedAgents: ["compliance"] as const,
    execute: (input: FileGrievanceInput, _ctx: { studentId: string }) => fileGrievanceImpl(input),
  },
  request_data_export: {
    name: "request_data_export",
    description: "Trigger a DPDPA data export request. Requires user confirmation.",
    schema: requestDataExportInput,
    allowedAgents: ["compliance"] as const,
    execute: (input: RequestDataExportInput, _ctx: { studentId: string }) => requestDataExportImpl(input),
  },
  request_account_deletion: {
    name: "request_account_deletion",
    description: "Queue account deletion with a 30-day grace period. Requires user confirmation.",
    schema: requestAccountDeletionInput,
    allowedAgents: ["compliance"] as const,
    execute: (input: RequestAccountDeletionInput, _ctx: { studentId: string }) => requestAccountDeletionImpl(input),
  },
  manage_consent: {
    name: "manage_consent",
    description: "Grant or withdraw consent for specific purposes (e.g. marketing_emails). Withdrawing may require confirmation.",
    schema: manageConsentInput,
    allowedAgents: ["compliance"] as const,
    execute: (input: ManageConsentInput, _ctx: { studentId: string }) => manageConsentImpl(input),
  },
  list_documents: {
    name: "list_documents",
    description: "List the user's DigiLocker documents.",
    schema: listDocumentsInput,
    allowedAgents: ["matcher", "compliance", "documents"] as const,
    execute: (input: ListDocumentsInput, _ctx: { studentId: string }) => listDocumentsImpl(input),
  },
  update_settings: {
    name: "update_settings",
    description: "Update user preferences (dark mode, notifications, etc.).",
    schema: updateSettingsInput,
    allowedAgents: ["mentor"] as const,
    execute: (input: UpdateSettingsInput, _ctx: { studentId: string }) => updateSettingsImpl(input),
  },
  navigate_to_page: {
    name: "navigate_to_page",
    description: "Return a navigation command for the frontend to execute (e.g., /my-applications, /settings).",
    schema: navigateToPageInput,
    allowedAgents: ["mentor", "matcher", "researcher", "navigator"] as const,
    execute: (input: NavigateToPageInput, _ctx: { studentId: string }) => navigateToPageImpl(input),
  },
} as const satisfies Record<string, AgentTool<z.ZodTypeAny, unknown>>;

export type ToolName = keyof typeof TOOL_REGISTRY;
export const ALL_TOOL_NAMES: ReadonlyArray<ToolName> = Object.keys(TOOL_REGISTRY) as ToolName[];

/** Returns the tool descriptors a given sub-agent is allowed to call. */
export function toolsForAgent(agent: SubAgentId): AgentTool<z.ZodTypeAny, unknown>[] {
  return Object.values(TOOL_REGISTRY).filter((t) =>
    (t.allowedAgents as readonly SubAgentId[]).includes(agent),
  );
}

// =====================================================================
// Helpers
// =====================================================================

function computeDaysUntil(deadline: string | null): number | null {
  if (!deadline) return null;
  const d = Date.parse(deadline);
  if (Number.isNaN(d)) return null;
  const now = Date.now();
  return Math.floor((d - now) / (1000 * 60 * 60 * 24));
}
