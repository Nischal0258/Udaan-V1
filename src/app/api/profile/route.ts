/**
 * GET  /api/profile — return the current user's profile (or null)
 * PUT  /api/profile — apply a partial update to the current user's profile
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie, AuthError } from "@/lib/auth";
import { getProfile, updateProfile, ProfileStoreError } from "@/lib/profile-store";
import { profileUpdateSchema } from "@/lib/schemas/profile";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const profile = await getProfile(session.userId);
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
        userId: session.userId,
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
