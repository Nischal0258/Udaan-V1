/**
 * POST /api/auth/signup
 *
 * Body: {
 *   phone: string (E.164),
 *   otpToken: string,
 *   fullName: string,
 *   dateOfBirth: string (YYYY-MM-DD),
 *   consents: Array<{ purpose, granted }>,
 *   policyVersion: string
 * }
 *
 * Completes signup: creates Supabase auth.users, public.users, profile,
 * records all consent decisions, and sets the session cookie.
 *
 * Idempotent: if a user with this phone already exists, returns 200 with
 * isNew=false. Otherwise returns 201 with isNew=true.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { signupSchema } from "@/lib/schemas/auth";
import { completeSignup, AuthError, SESSION_COOKIE_NAME, SESSION_TTL, issueSessionCookie } from "@/lib/auth";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // All required consents must be granted if provided.
  if (parsed.data.consents.length > 0) {
    const allGranted = parsed.data.consents.every((c) => c.granted);
    if (!allGranted) {
      return NextResponse.json(
        {
          error:
            "All required consents must be granted to create an account. To decline, do not submit signup.",
          declined: parsed.data.consents.filter((c) => !c.granted).map((c) => c.purpose),
        },
        { status: 422 },
      );
    }
  }

  const meta = getRequestMeta();

  try {
    const { user, isNew } = await completeSignup(parsed.data, meta);
    const sessionToken = issueSessionCookie(user.id, user.role);
    cookies().set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL,
    });
    return NextResponse.json(
      {
        isNew,
        user: {
          id: user.id,
          role: user.role,
          fullName: user.full_name,
          phone: user.phone,
          isMinor: user.is_minor,
        },
      },
      { status: isNew ? 201 : 200 },
    );
  } catch (err) {
    if (err instanceof AuthError) {
      const status = err.code === "account_deleted" ? 403 : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
