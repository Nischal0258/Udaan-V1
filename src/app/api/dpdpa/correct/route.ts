/**
 * POST /api/dpdpa/correct
 *
 * Body: CorrectionRequestInput
 *   { corrections: [{ field, value, reason? }, ...], policyVersion, note? }
 *
 * Auth: requires a valid session cookie.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie } from "@/lib/auth";
import { correctionRequestSchema } from "@/lib/schemas/dpdpa";
import { correctUserData, DpdpaError } from "@/lib/dpdpa";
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
  const parsed = correctionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const result = await correctUserData(session.userId, parsed.data, meta);
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    if (e instanceof DpdpaError) {
      const status = e.code === "invalid_value" || e.code === "field_not_editable" ? 400 : 500;
      return NextResponse.json({ error: e.message, code: e.code }, { status });
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal error" },
      { status: 500 },
    );
  }
}
