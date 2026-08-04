/**
 * GET /api/auth/me
 *
 * Returns the current user (from the session cookie) or 401 if no
 * session. Used by the UI to know whether to render the "Sign in" CTA
 * or the "Dashboard" CTA.
 */
import { NextResponse } from "next/server";
import { findUserById } from "@/lib/auth";
import { getServiceClient } from "@/lib/db";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const user = await findUserById(getServiceClient(), authUser.id);
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  if (user.is_deleted) {
    return NextResponse.json(
      {
        user: null,
        scheduledForDeletion: true,
        message: "Account scheduled for deletion",
      },
      { status: 200 },
    );
  }
  return NextResponse.json({
    user: {
      id: user.id,
      role: user.role,
      fullName: user.full_name,
      phone: user.phone,
      isMinor: user.is_minor,
    },
  });
}
