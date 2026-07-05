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
import { verifyOtpSchema } from "@/lib/schemas/auth";
import { verifyOtp, OtpNetworkError } from "@/lib/msg91";
import { issueOtpToken } from "@/lib/auth";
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

    const otpToken = issueOtpToken(parsed.data.phone);

    // Audit the verification event (without recording the OTP itself).
    const meta = getRequestMeta();
    // We log here even though userId is null at this point — the audit
    // log's `metadata.phone` lets us correlate with the later signup.
    // Note: writes to audit_log require a user_id, so we defer this until
    // after signup (the `signup_completed` event covers the full flow).

    return NextResponse.json({
      verified: true,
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
