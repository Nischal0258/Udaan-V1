/**
 * GET  /api/applications — return the current student's own applications
 * POST /api/applications — create or fetch an application (idempotent on
 *                          (student_id, opportunity_id)). status defaults
 *                          to 'saved' (bookmark) but can be 'applied' to
 *                          record a real application.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
  findUserById,
} from "@/lib/auth";
import {
  createApplication,
  listApplicationsForStudent,
  OpportunityStoreError,
} from "@/lib/opportunity-store";
import { getServiceClient } from "@/lib/db";
import { createApplicationSchema } from "@/lib/schemas/opportunity";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const apps = await listApplicationsForStudent(session.userId);
    return NextResponse.json({ applications: apps });
  } catch (err) {
    if (err instanceof OpportunityStoreError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await findUserById(getServiceClient(), session.userId);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = createApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const app = await createApplication(
      { actor: { id: user.id, role: user.role }, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      user.id,
      parsed.data,
    );
    return NextResponse.json({ application: app }, { status: 201 });
  } catch (err) {
    if (err instanceof OpportunityStoreError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
