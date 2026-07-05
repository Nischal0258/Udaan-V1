/**
 * GET /opportunities/[id]/apply-redirect
 *
 * Tracked redirect to the external application URL. Records a
 * `redirect_tracked` audit row with the actor's id (if signed in) and
 * the opportunity id, then 302s to `application_url`.
 *
 * The "Save" call is separate (handled by /api/applications). The
 * "Apply now" button on the detail page uses this endpoint so we can
 * observe the click-through funnel without depending on browser
 * analytics.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
} from "@/lib/auth";
import { getServiceClient } from "@/lib/db";
import { getOpportunityById, OpportunityStoreError } from "@/lib/opportunity-store";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  ctx: { params: { id: string } },
): Promise<NextResponse> {
  const opp = await getOpportunityById(ctx.params.id).catch((e: unknown) => {
    if (e instanceof OpportunityStoreError) {
      return null;
    }
    throw e;
  });
  if (!opp) {
    return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
  }
  if (!opp.application_url) {
    return NextResponse.json(
      { error: "This opportunity has no external application URL" },
      { status: 400 },
    );
  }

  // Best-effort audit. If the DB write fails we still redirect.
  try {
    const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
    const meta = getRequestMeta();
    const client = getServiceClient();
    await client.from("audit_log").insert({
      user_id: session?.userId ?? null,
      action: "opportunity_apply_redirect",
      resource_type: "opportunity",
      resource_id: opp.id,
      ip_address: meta.ipAddress ?? null,
      user_agent: meta.userAgent ?? null,
      metadata: { referer: request.headers.get("referer") ?? null },
    });
  } catch {
    // intentionally swallowed — analytics should never block the user
  }

  return NextResponse.redirect(opp.application_url, { status: 302 });
}
