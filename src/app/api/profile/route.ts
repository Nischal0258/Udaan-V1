/**
 * GET  /api/profile — return the current user's profile (or null)
 * PUT  /api/profile — apply a partial update to the current user's profile
 */
import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth";
import { getProfile, updateProfile, ProfileStoreError } from "@/lib/profile-store";
import { profileUpdateSchema } from "@/lib/schemas/profile";
import { getRequestMeta } from "@/lib/request";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const profile = await getProfile(authUser.id);
    return NextResponse.json({ profile });
  } catch (err) {
    if (err instanceof ProfileStoreError) {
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

export async function PUT(request: Request): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const profile = await updateProfile(
      {
        userId: authUser.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
      parsed.data,
    );
    return NextResponse.json({ profile });
  } catch (err) {
    if (err instanceof ProfileStoreError) {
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
