/**
 * GET /api/admin/tax-ids/[id] — platform_admin only. Decrypts a tax
 * ID and returns its plaintext value. Every call writes a
 * `tax_id_admin_decrypted` audit row.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
  findUserById,
} from "@/lib/auth";
import {
  adminDecryptTaxId,
  TaxIdStoreError,
} from "@/lib/tax-id-store";
import { getServiceClient } from "@/lib/db";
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
  const user = await findUserById(getServiceClient(), session.userId);
  if (!user || user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const meta = getRequestMeta();
  try {
    const decrypted = await adminDecryptTaxId(
      { actorId: user.id, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      ctx.params.id,
    );
    return NextResponse.json({ item: decrypted });
  } catch (err) {
    if (err instanceof TaxIdStoreError) {
      if (err.code === "P0002") {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      return NextResponse.json({ error: err.message, code: err.code }, { status: 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
