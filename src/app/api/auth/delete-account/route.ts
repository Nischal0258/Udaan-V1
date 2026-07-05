/**
 * POST /api/auth/delete-account
 *
 * Body: { reason: "user_request" | "consent_withdrawn_all" | "platform_purge" | "fraud", note?: string }
 *
 * Auth: requires a valid session cookie.
 *
 * Soft-deletes the user and enqueues a hard-purge 30 days out. Returns
 * the ticket id and the scheduled purge date.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { deleteAccountSchema } from "@/lib/schemas/auth";
import { SESSION_COOKIE_NAME, verifySessionCookie, AuthError } from "@/lib/auth";
import { requestDeletion, DeletionQueueError } from "@/lib/deletion-queue";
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
  const parsed = deleteAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const meta = getRequestMeta();

  try {
    const result = await requestDeletion(session.userId, parsed.data, meta);
    // Clear the session cookie so the user is signed out.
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
  } catch (err) {
    if (err instanceof DeletionQueueError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
