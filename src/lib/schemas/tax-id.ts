/**
 * Zod schemas for the tax identifier framework (WP-9).
 *
 * Validation flow: every `addTaxId` call goes through
 * `validateAndNormalizeTaxId` from the registry. The schemas here
 * ensure structural correctness (jurisdiction code, identifier type,
 * raw value bounds); the registry handles the per-jurisdiction
 * checksum and normalization.
 */
import { z } from "zod";
import { countryCodeSchema } from "@/lib/tax-id-registry";
import { TAX_ID_REGISTRY } from "@/lib/tax-id-registry";

/** All supported (jurisdiction, identifierType) pairs as a union. */
export const SUPPORTED_TAX_ID_PAIRS: ReadonlyArray<{
  jurisdiction: string;
  identifierType: string;
}> = TAX_ID_REGISTRY.map((k) => ({
  jurisdiction: k.jurisdiction,
  identifierType: k.identifierType,
}));

/** The (jurisdiction, identifierType) tuple as a Zod refinement. */
export const taxIdPairSchema = z
  .object({
    jurisdiction: countryCodeSchema,
    identifierType: z.string().min(1).max(60),
  })
  .refine(
    (p) =>
      TAX_ID_REGISTRY.some(
        (k) => k.jurisdiction === p.jurisdiction && k.identifierType === p.identifierType,
      ),
    { message: "Unsupported (jurisdiction, identifierType) combination" },
  );


export const addTaxIdSchema = z
  .object({
    jurisdiction: countryCodeSchema,
    identifierType: z.string().min(1).max(60),
    value: z.string().min(1).max(64),
    /** Verification source. Defaults to "self_attested". */
    verifySource: z.enum(["self_attested", "partner_api", "manual"]).default("self_attested"),
  })
  .refine(
    (p) =>
      TAX_ID_REGISTRY.some(
        (k) => k.jurisdiction === p.jurisdiction && k.identifierType === p.identifierType,
      ),
    { message: "Unsupported (jurisdiction, identifierType) combination" },
  );
export type AddTaxIdInput = z.infer<typeof addTaxIdSchema>;

/** Filter when listing the current user's tax IDs. */
export const listTaxIdsQuerySchema = z.object({
  jurisdiction: countryCodeSchema.optional(),
});
export type ListTaxIdsQuery = z.infer<typeof listTaxIdsQuerySchema>;
