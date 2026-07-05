/**
 * GET  /api/dpdpa/export — returns the structured export as JSON.
 * POST /api/dpdpa/export — alias that takes the same body schema
 *                           (a "format" hint) and returns the same
 *                           payload. POST is preferred from the UI
 *                           because GETs are often cached or logged
 *                           in places where we don't want the export
 *                           payload to appear.
 *
 * Auth: requires a valid session cookie.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie } from "@/lib/auth";
import { exportRequestSchema } from "@/lib/schemas/dpdpa";
import { exportUserData, DpdpaError } from "@/lib/dpdpa";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  return runExport({ format: "json" });
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // Empty body is fine; we just use defaults.
  }
  const parsed = exportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  return runExport(parsed.data);
}

async function runExport(input: { format: "json"; note?: string | undefined }): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const meta = getRequestMeta();
  try {
    const payload = await exportUserData(session.userId, input, meta);
    // Set a Content-Disposition so the browser offers to save the file.
    const filename = `dpdpa-export-${new Date().toISOString().slice(0, 10)}.json`;
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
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
