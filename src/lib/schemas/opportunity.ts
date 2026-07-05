/**
 * Zod schemas for opportunities + applications.
 */
import { z } from "zod";
import type {
  OpportunityType,
  OpportunityStatus,
  ApplicationStatus,
} from "@/lib/db.types";

export const OPPORTUNITY_TYPES = ["study", "work", "professional", "scholarship"] as const;
export const OPPORTUNITY_STATUSES = ["draft", "published", "closed"] as const;
export const APPLICATION_STATUSES = [
  "saved",
  "applied",
  "in_review",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
] as const;

// Type-level assertions that the as-const literal arrays are
// structurally identical to the union types in db.types.ts. This catches
// any future drift between the schema and the DB.
const _opportunityTypeCheck: readonly OpportunityType[] = OPPORTUNITY_TYPES;
const _opportunityStatusCheck: readonly OpportunityStatus[] = OPPORTUNITY_STATUSES;
const _applicationStatusCheck: readonly ApplicationStatus[] = APPLICATION_STATUSES;
void _opportunityTypeCheck;
void _opportunityStatusCheck;
void _applicationStatusCheck;

export const countryCodeSchema = z
  .string()
  .length(2)
  .regex(/^[A-Z]{2}$/, "Country code must be ISO 3166-1 alpha-2");

export const urlOrEmpty = z.string().url().or(z.literal("")).optional();

export const createOpportunitySchema = z.object({
  title: z.string().min(3).max(200),
  type: z.enum(OPPORTUNITY_TYPES),
  hostOrganization: z.string().min(2).max(180),
  hostUniversityId: z.string().uuid().nullable().optional(),
  country: countryCodeSchema,
  city: z.string().max(120).nullable().optional(),
  program: z.string().max(180).nullable().optional(),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  costInr: z.number().min(0).max(100_000_000).nullable().optional(),
  currency: z.string().length(3).default("INR"),
  eligibility: z.string().max(2000).nullable().optional(),
  languageRequirements: z.string().max(500).nullable().optional(),
  applicationUrl: urlOrEmpty,
  tags: z.array(z.string().min(1).max(40)).max(20).default([]),
  status: z.enum(OPPORTUNITY_STATUSES).default("draft"),
  description: z.string().min(1).max(5000),
  shortSummary: z.string().max(500).nullable().optional(),
  // For pgvector search embeddings (computed server-side, never accepted
  // from the client; the store generates and writes this on create/update).
});
export type CreateOpportunityInput = z.infer<typeof createOpportunitySchema>;

export const updateOpportunitySchema = createOpportunitySchema.partial();
export type UpdateOpportunityInput = z.infer<typeof updateOpportunitySchema>;

export const listOpportunitiesQuerySchema = z.object({
  type: z.enum(OPPORTUNITY_TYPES).optional(),
  country: countryCodeSchema.optional(),
  status: z.enum(OPPORTUNITY_STATUSES).optional(),
  hostUniversityId: z.string().uuid().optional(),
  q: z.string().max(120).optional(),
  deadlineBefore: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  sort: z.enum(["deadline_asc", "deadline_desc", "created_desc", "title_asc"]).default("created_desc"),
});
export type ListOpportunitiesQuery = z.infer<typeof listOpportunitiesQuerySchema>;

export const createApplicationSchema = z.object({
  opportunityId: z.string().uuid(),
  notes: z.string().max(2000).nullable().optional(),
  status: z.enum(APPLICATION_STATUSES).default("saved"),
});
export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;

export const updateApplicationSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  notes: z.string().max(2000).nullable().optional(),
});
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;

/**
 * Allowed application status transitions. Enforced by the store. Any
 * transition not listed is rejected with an `IllegalApplicationTransitionError`.
 */
export const APPLICATION_STATUS_TRANSITIONS: Record<
  ApplicationStatus,
  ReadonlyArray<ApplicationStatus>
> = {
  saved: ["applied", "withdrawn"],
  applied: ["in_review", "rejected", "withdrawn"],
  in_review: ["interview", "rejected", "withdrawn"],
  interview: ["offer", "rejected", "withdrawn"],
  offer: ["withdrawn"],
  rejected: [],
  withdrawn: [],
};
