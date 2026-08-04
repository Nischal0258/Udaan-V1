/**
 * GET  /api/applications — return the current student's own applications
 * POST /api/applications — create or fetch an application (idempotent on
 *                          (student_id, opportunity_id)). status defaults
 *                          to 'saved' (bookmark) but can be 'applied' to
 *                          record a real application.
 */
import { NextResponse } from "next/server";
import { findUserById } from "@/lib/auth";
import { getServiceClient } from "@/lib/db";
import {
  createApplication,
  listApplicationsForStudent,
  OpportunityStoreError,
} from "@/lib/opportunity-store";
import { createApplicationSchema } from "@/lib/schemas/opportunity";
import { getRequestMeta } from "@/lib/request";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const apps = await listApplicationsForStudent(authUser.id);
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
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await findUserById(getServiceClient(), authUser.id);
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
