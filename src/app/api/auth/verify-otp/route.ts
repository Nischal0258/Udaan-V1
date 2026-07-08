/**
 * POST /api/auth/verify-otp
 *
 * Body: { phone: string (E.164), otp: string }
 *
 * Verifies the OTP against MSG91 (or dev fallback). On success, issues
 * a one-time otp_token (HMAC-signed JWT, 10-min TTL) that must be passed
 * to /api/auth/signup.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyOtpSchema } from "@/lib/schemas/auth";
import { verifyOtp, OtpNetworkError } from "@/lib/msg91";
import {
  issueOtpToken,
  findUserByPhone,
  issueSessionCookie,
  SESSION_COOKIE_NAME,
  SESSION_TTL,
} from "@/lib/auth";
import { getRequestMeta } from "@/lib/request";
import { getServiceClient } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = verifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const result = await verifyOtp({
      phone: parsed.data.phone,
      otp: parsed.data.otp,
    });
    if (!result.verified) {
      return NextResponse.json(
        { error: "OTP verification failed", reason: result.error },
        { status: 401 },
      );
    }

    const meta = getRequestMeta();
    const service = getServiceClient();
    const existing = await findUserByPhone(service, parsed.data.phone);

    if (existing) {
      if (existing.is_deleted) {
        return NextResponse.json(
          {
            error: "This account has been scheduled for deletion. Contact support to restore.",
            code: "account_deleted",
          },
          { status: 403 },
        );
      }

      const sessionToken = issueSessionCookie(existing.id, existing.role);
      cookies().set(SESSION_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_TTL,
      });

      // Audit the successful login
      await service.from("audit_log").insert({
        user_id: existing.id,
        action: "login_success",
        resource_type: "user",
        resource_id: existing.id,
        ip_address: meta.ipAddress ?? null,
        user_agent: meta.userAgent ?? null,
        metadata: {},
      });

      return NextResponse.json({
        verified: true,
        isNew: false,
        user: {
          id: existing.id,
          role: existing.role,
          fullName: existing.full_name,
          phone: existing.phone,
          isMinor: existing.is_minor,
        },
      });
    }

    // New user: return otpToken to complete profile setup/signup
    const otpToken = issueOtpToken(parsed.data.phone);

    return NextResponse.json({
      verified: true,
      isNew: true,
      otpToken,
      expiresInSeconds: 600,
      meta: { ipAddress: meta.ipAddress, userAgent: meta.userAgent },
    });
  } catch (err) {
    if (err instanceof OtpNetworkError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}

