/**
 * POST /api/dpdpa/grievance — file a new grievance.
 * GET  /api/dpdpa/grievance — list the principal's grievances.
 *
 * Auth: requires a valid session cookie.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie } from "@/lib/auth";
import { grievanceCreateSchema } from "@/lib/schemas/dpdpa";
import { createGrievance, listGrievances, DpdpaError } from "@/lib/dpdpa";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await listGrievances(session.userId);
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    if (e instanceof DpdpaError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 500 });
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal error" },
      { status: 500 },
    );
  }
}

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
  const parsed = grievanceCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const result = await createGrievance(session.userId, parsed.data, meta);
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    if (e instanceof DpdpaError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 500 });
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal error" },
      { status: 500 },
    );
  }
}
