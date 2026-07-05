/**
 * DELETE /api/digilocker/documents/[id]
 *
 * Auth: requires a valid session cookie.
 *
 * Revokes (soft-deletes) a stored Digilocker document. The actual
 * `document_data` payload is nulled out; the row, the original consent
 * record, and a fresh `consent_withdrawn` row are preserved for audit.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { revokeDigilockerDocSchema } from "@/lib/schemas/digilocker";
import { SESSION_COOKIE_NAME, verifySessionCookie, AuthError } from "@/lib/auth";
import {
  revokeDigilockerDocument,
  DigilockerStoreError,
} from "@/lib/digilocker-store";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  context: { params: { id: string } },
): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const docId = context.params.id;
  if (!docId) {
    return NextResponse.json({ error: "Missing document id" }, { status: 400 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // No body is fine for DELETE; default to empty.
  }
  const parsed = revokeDigilockerDocSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const meta = getRequestMeta();
  try {
    const result = await revokeDigilockerDocument({
      userId: session.userId,
      documentId: docId,
      note: parsed.data.note,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return NextResponse.json(result, { status: 200 });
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
