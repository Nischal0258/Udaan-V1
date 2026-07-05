/**
 * POST /api/profile/onboarding
 *
 * Body: OnboardingInput (Zod-validated).
 * Auth: requires a valid session cookie.
 *
 * Applies the full onboarding payload and marks `onboarding_completed`
 * to true. Records a profile_storage consent row. Idempotent: if the
 * user has already onboarded, the existing values are overwritten with
 * the new payload (i.e. the user can re-run the wizard to fix mistakes).
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie, AuthError } from "@/lib/auth";
import { completeOnboarding, ProfileStoreError } from "@/lib/profile-store";
import { onboardingSchema } from "@/lib/schemas/profile";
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
  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const profile = await completeOnboarding(
      {
        userId: session.userId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
      parsed.data,
    );
    return NextResponse.json({ profile }, { status: 200 });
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
