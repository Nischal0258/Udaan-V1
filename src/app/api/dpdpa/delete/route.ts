/**
 * POST /api/dpdpa/delete
 *
 * Right to erasure under DPDPA §12. Same semantics as
 * /api/auth/delete-account, but exposed under the DPDPA namespace so
 * the data-principal-rights surface is unified.
 *
 * Auth: requires a valid session cookie.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie } from "@/lib/auth";
import { dpdpaDeleteRequestSchema } from "@/lib/schemas/dpdpa";
import { deleteUserData } from "@/lib/dpdpa";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = dpdpaDeleteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const { reason, note } = parsed.data;
    const result = await deleteUserData(session.userId, { reason, note }, meta);
    // Clear the session cookie so the user is signed out (mirrors
    // /api/auth/delete-account).
    cookies().set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0 });
    return NextResponse.json(
      {
        ticketId: result.ticketId,
        scheduledFor: result.scheduledFor,
        gracePeriodDays: result.gracePeriodDays,
        message:
          "Account scheduled for deletion. You have a 30-day grace period to cancel by signing in again.",
      },
      { status: 200 },
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal error" },
      { status: 500 },
    );
  }
}
