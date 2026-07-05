/**
 * POST /api/auth/request-otp
 *
 * Body: { phone: string (E.164) }
 *
 * Triggers an OTP send via MSG91 (or dev fallback). On success, returns
 * 200 with the request id and a dev OTP if in dev mode. Rate-limited
 * to 1 request per phone per 30 seconds (in-process), and 3 per 5 minutes
 * upstream (MSG91).
 */
import { NextResponse } from "next/server";
import { requestOtpSchema } from "@/lib/schemas/auth";
import { sendOtp, OtpCooldownError, OtpNetworkError, isInCooldown } from "@/lib/msg91";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = requestOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (isInCooldown(parsed.data.phone)) {
    return NextResponse.json(
      { error: "OTP was sent recently. Please wait 30 seconds before requesting another." },
      { status: 429 },
    );
  }

  try {
    const result = await sendOtp({ phone: parsed.data.phone });
    return NextResponse.json({
      accepted: result.accepted,
      requestId: result.requestId,
      expiresInSeconds: result.expiresInSeconds,
      // Include dev OTP only when NODE_ENV !== 'production' AND no MSG91 key
      devOtp: result.devOtp,
    });
  } catch (err) {
    if (err instanceof OtpCooldownError) {
      return NextResponse.json(
        { error: err.message, cooldownSeconds: err.cooldownSeconds },
        { status: 429 },
      );
    }
    if (err instanceof OtpNetworkError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
