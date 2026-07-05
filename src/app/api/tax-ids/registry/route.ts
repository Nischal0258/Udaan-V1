/**
 * GET /api/tax-ids/registry — public list of supported (jurisdiction,
 * identifierType) pairs. The validator and normalizer functions are
 * stripped before returning so the client only gets UI metadata.
 */
import { NextResponse } from "next/server";
import {
  TAX_ID_REGISTRY,
  groupRegistryByJurisdiction,
  toPublicKind,
} from "@/lib/tax-id-registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    items: TAX_ID_REGISTRY.map(toPublicKind),
    byJurisdiction: Object.fromEntries(
      Object.entries(groupRegistryByJurisdiction()).map(([k, v]) => [k, v.map(toPublicKind)]),
    ),
  });
}
