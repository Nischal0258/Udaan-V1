/**
 * GET    /api/tax-ids/[id]  — return one (own only; metadata only)
 * DELETE /api/tax-ids/[id]  — remove (own only)
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
} from "@/lib/auth";
import {
  deleteTaxId,
  getTaxIdForUser,
  TaxIdStoreError,
} from "@/lib/tax-id-store";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  ctx: { params: { id: string } },
): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const item = await getTaxIdForUser(session.userId, ctx.params.id);
    if (!item) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ item });
  } catch (err) {
    if (err instanceof TaxIdStoreError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  ctx: { params: { id: string } },
): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const meta = getRequestMeta();
  try {
    await deleteTaxId(
      { actorId: session.userId, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      session.userId,
      ctx.params.id,
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof TaxIdStoreError) {
      if (err.code === "not_found") {
        return NextResponse.json({ error: err.message, code: err.code }, { status: 404 });
      }
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
