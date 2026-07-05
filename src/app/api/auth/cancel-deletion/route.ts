/**
 * POST /api/auth/cancel-deletion
 *
 * Cancels a pending account deletion during the 30-day grace period.
 * Requires a valid session cookie (the user must sign in again first).
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie } from "@/lib/auth";
import { cancelDeletion, DeletionQueueError } from "@/lib/deletion-queue";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const meta = getRequestMeta();
  try {
    const result = await cancelDeletion(session.userId, meta);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof DeletionQueueError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
