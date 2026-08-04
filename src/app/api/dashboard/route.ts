/**
 * GET /api/dashboard
 *
 * Auth: requires a valid session cookie.
 *
 * Returns the aggregated dashboard payload for the current user:
 *   - profile + onboarding status
 *   - application status counts + 5 most recent
 *   - Digilocker doc count + summary list
 *   - 0-3 suggestions for the user
 */
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { AuthError } from "@/lib/auth";
import { getDashboard, DashboardError } from "@/lib/dashboard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  
  try {
    const payload = await getDashboard(user.id);
    return NextResponse.json(payload);
  } catch (err) {
    if (err instanceof DashboardError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
