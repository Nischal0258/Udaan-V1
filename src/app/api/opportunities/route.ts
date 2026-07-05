/**
 * GET  /api/opportunities  — public list, paginated, filterable
 * POST /api/opportunities  — admin only: create
 *
 * Public reads use the service client (RLS would also permit them, but the
 * service client returns the full row including `embedding` which RLS
 * strips). Admin writes are gated by role.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
  findUserById,
} from "@/lib/auth";
import {
  listOpportunities,
  createOpportunity,
  OpportunityStoreError,
} from "@/lib/opportunity-store";
import { getServiceClient } from "@/lib/db";
import {
  listOpportunitiesQuerySchema,
  createOpportunitySchema,
} from "@/lib/schemas/opportunity";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const parsed = listOpportunitiesQuerySchema.safeParse({
    type: url.searchParams.get("type") ?? undefined,
    country: url.searchParams.get("country") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    hostUniversityId: url.searchParams.get("hostUniversityId") ?? undefined,
    q: url.searchParams.get("q") ?? undefined,
    deadlineBefore: url.searchParams.get("deadlineBefore") ?? undefined,
    page: url.searchParams.get("page") ?? undefined,
    pageSize: url.searchParams.get("pageSize") ?? undefined,
    sort: url.searchParams.get("sort") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const result = await listOpportunities(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof OpportunityStoreError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await findUserById(getServiceClient(), session.userId);
  if (!user || !["platform_admin", "university_admin"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = createOpportunitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const opp = await createOpportunity(
      { actor: { id: user.id, role: user.role }, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      parsed.data,
    );
    return NextResponse.json({ opportunity: opp }, { status: 201 });
  } catch (err) {
    if (err instanceof OpportunityStoreError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
