/**
 * POST /api/universities/[slug]/partnerships  — admin
 *
 * Create a partnership tied to a university identified by slug.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
  AuthError,
  findUserById,
} from "@/lib/auth";
import { getServiceClient } from "@/lib/db";
import {
  getUniversityBySlug,
  createPartnership,
  UniversityStoreError,
} from "@/lib/university-store";
import { createPartnershipSchema } from "@/lib/schemas/university";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: { slug: string } },
): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await findUserById(getServiceClient(), session.userId);
  if (!user || !["platform_admin", "university_admin"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const uni = await getUniversityBySlug(context.params.slug);
  if (!uni) return NextResponse.json({ error: "University not found" }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = createPartnershipSchema.safeParse({ ...(body as object), universityId: uni.id });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const part = await createPartnership(
      { actor: { id: user.id, role: user.role }, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      parsed.data,
    );
    return NextResponse.json({ partnership: part }, { status: 201 });
  } catch (err) {
    if (err instanceof UniversityStoreError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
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
