/**
 * GET    /api/universities/[slug]  — public
 * PATCH  /api/universities/[slug]  — admin
 * DELETE /api/universities/[slug]  — platform_admin only
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie, AuthError, findUserById } from "@/lib/auth";
import { getServiceClient } from "@/lib/db";
import {
  getUniversityBySlug,
  updateUniversity,
  deleteUniversity,
  UniversityStoreError,
} from "@/lib/university-store";
import { updateUniversitySchema } from "@/lib/schemas/university";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: { slug: string } },
): Promise<NextResponse> {
  try {
    const uni = await getUniversityBySlug(context.params.slug);
    if (!uni) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ university: uni });
  } catch (err) {
    if (err instanceof UniversityStoreError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}

export async function PATCH(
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
  if (!uni) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = updateUniversitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const updated = await updateUniversity(
      { actor: { id: user.id, role: user.role }, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      uni.id,
      parsed.data,
    );
    return NextResponse.json({ university: updated });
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

export async function DELETE(
  _request: Request,
  context: { params: { slug: string } },
): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await findUserById(getServiceClient(), session.userId);
  if (!user || user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const uni = await getUniversityBySlug(context.params.slug);
  if (!uni) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const meta = getRequestMeta();
  try {
    await deleteUniversity(
      { actor: { id: user.id, role: user.role }, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      uni.id,
    );
    return NextResponse.json({ ok: true });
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
