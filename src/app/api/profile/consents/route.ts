/**
 * GET /api/profile/consents
 *
 * Returns the principal's currently-granted (or currently-withdrawn)
 * consent rows, one per purpose. The `current_consents` view collapses
 * the append-only `consent_records` table to the latest row per
 * (user_id, purpose) pair, which is what the /settings/privacy consent
 * tab needs to render the live status.
 *
 * Auth: requires a valid session cookie.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie } from "@/lib/auth";
import { getServiceClient } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CurrentConsentRow {
  id: string;
  user_id: string;
  purpose: string;
  granted: boolean;
  policy_version: string;
  updated_at: string;
}

export async function GET(): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const client = getServiceClient();
  const { data, error } = await client
    .from("current_consents")
    .select("id, user_id, purpose, granted, policy_version, updated_at")
    .eq("user_id", session.userId)
    .order("purpose", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Failed to read current consents", details: error.message },
      { status: 500 },
    );
  }

  const consents: CurrentConsentRow[] = (data ?? []) as CurrentConsentRow[];
  return NextResponse.json({ consents }, { status: 200 });
}
