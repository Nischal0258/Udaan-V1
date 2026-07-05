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
import { getProfile } from "@/lib/profile-store";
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

// =====================================================================
// Tool descriptor + executor
// =====================================================================

export interface AgentTool<TSchema extends z.ZodTypeAny, TResult> {
  name: string;
  description: string;
  schema: TSchema;
  /** Allowed sub-agents. Used by the supervisor for access control. */
  allowedAgents: ReadonlyArray<"matcher" | "mentor" | "researcher" | "compliance">;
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
