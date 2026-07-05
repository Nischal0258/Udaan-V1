/**
 * GET /api/digilocker/documents
 *
 * Auth: requires a valid session cookie.
 *
 * Returns the caller's stored Digilocker documents (redacted) — by default
 * active documents only. Pass ?includeRevoked=1 to include revoked entries.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie, AuthError } from "@/lib/auth";
import { listUserDigilockerDocuments, DigilockerStoreError } from "@/lib/digilocker-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const includeRevoked = url.searchParams.get("includeRevoked") === "1";

  try {
    const documents = await listUserDigilockerDocuments(session.userId, {
      includeRevoked,
    });
    return NextResponse.json({ documents });
  } catch (err) {
    if (err instanceof DigilockerStoreError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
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
