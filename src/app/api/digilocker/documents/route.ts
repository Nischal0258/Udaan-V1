/**
 * GET /api/digilocker/documents
 *
 * Auth: requires a valid session cookie.
 *
 * Returns the caller's stored Digilocker documents (redacted) — by default
 * active documents only. Pass ?includeRevoked=1 to include revoked entries.
 */
import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth";
import { listUserDigilockerDocuments, DigilockerStoreError } from "@/lib/digilocker-store";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const includeRevoked = url.searchParams.get("includeRevoked") === "1";

  try {
    const documents = await listUserDigilockerDocuments(authUser.id, {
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
