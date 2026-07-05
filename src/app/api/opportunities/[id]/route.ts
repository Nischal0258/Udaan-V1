/**
 * GET    /api/opportunities/[id]  — public detail
 * PATCH  /api/opportunities/[id]  — admin only: update (re-embeds if text changed)
 * DELETE /api/opportunities/[id]  — platform_admin only: delete
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
  findUserById,
} from "@/lib/auth";
import {
  getOpportunityById,
  updateOpportunity,
  deleteOpportunity,
  OpportunityStoreError,
} from "@/lib/opportunity-store";
import { getServiceClient } from "@/lib/db";
import { updateOpportunitySchema } from "@/lib/schemas/opportunity";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  ctx: { params: { id: string } },
): Promise<NextResponse> {
  try {
    const opp = await getOpportunityById(ctx.params.id);
    if (!opp) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ opportunity: opp });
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

export async function PATCH(
  request: Request,
  ctx: { params: { id: string } },
): Promise<NextResponse> {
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
  const parsed = updateOpportunitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const opp = await updateOpportunity(
      { actor: { id: user.id, role: user.role }, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      ctx.params.id,
      parsed.data,
    );
    return NextResponse.json({ opportunity: opp });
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

export async function DELETE(
  _request: Request,
  ctx: { params: { id: string } },
): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await findUserById(getServiceClient(), session.userId);
  if (!user || user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const meta = getRequestMeta();
  try {
    await deleteOpportunity(
      { actor: { id: user.id, role: user.role }, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      ctx.params.id,
    );
    return NextResponse.json({ ok: true });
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
