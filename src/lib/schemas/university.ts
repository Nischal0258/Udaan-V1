/**
 * Zod schemas for university partnerships.
 *
 * The shared shape is used by the admin CRUD API and the public read
 * endpoints. Slug is required and lowercased-on-write by the store.
 */
import { z } from "zod";

export const UNIVERSITY_STATUSES = ["prospect", "active", "paused", "terminated"] as const;

export const PARTNERSHIP_TYPES = [
  "research",
  "exchange",
  "scholarship",
  "internship",
  "twinning",
  "other",
] as const;

export const PARTNERSHIP_STATUSES = ["active", "expired", "terminated"] as const;

export const slugSchema = z
  .string()
  .min(2, "Slug must be at least 2 characters")
  .max(80, "Slug must be at most 80 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, digits, and hyphens only");

export const countryCodeSchema = z
  .string()
  .length(2)
  .regex(/^[A-Z]{2}$/, "Country code must be ISO 3166-1 alpha-2");

export const urlSchema = z.string().url().or(z.literal("")).optional();

export const createUniversitySchema = z.object({
  name: z.string().min(2).max(180),
  slug: slugSchema,
  country: countryCodeSchema,
  city: z.string().max(120).nullable().optional(),
  website: urlSchema,
  logoUrl: urlSchema,
  description: z.string().max(2000).nullable().optional(),
  foundedYear: z.number().int().min(1000).max(2100).nullable().optional(),
  rankingGlobal: z.number().int().min(1).max(10000).nullable().optional(),
  status: z.enum(UNIVERSITY_STATUSES).default("prospect"),
});
export type CreateUniversityInput = z.infer<typeof createUniversitySchema>;

export const updateUniversitySchema = createUniversitySchema.partial();
export type UpdateUniversityInput = z.infer<typeof updateUniversitySchema>;

export const createPartnershipSchema = z.object({
  universityId: z.string().uuid(),
  partnershipType: z.enum(PARTNERSHIP_TYPES),
  partnershipSince: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  partnershipUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  documentUrl: urlSchema,
  notes: z.string().max(2000).nullable().optional(),
  status: z.enum(PARTNERSHIP_STATUSES).default("active"),
});
export type CreatePartnershipInput = z.infer<typeof createPartnershipSchema>;

export const updatePartnershipSchema = createPartnershipSchema.partial();
export type UpdatePartnershipInput = z.infer<typeof updatePartnershipSchema>;

export const listUniversitiesQuerySchema = z.object({
  country: countryCodeSchema.optional(),
  status: z.enum(UNIVERSITY_STATUSES).optional(),
  q: z.string().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListUniversitiesQuery = z.infer<typeof listUniversitiesQuerySchema>;
