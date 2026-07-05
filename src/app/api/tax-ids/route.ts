/**
 * GET  /api/tax-ids  — list the current user's tax IDs (metadata only)
 * POST /api/tax-ids  — add a new tax ID
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
} from "@/lib/auth";
import {
  addTaxId,
  listTaxIdsForUser,
  TaxIdStoreError,
} from "@/lib/tax-id-store";
import {
  addTaxIdSchema,
  listTaxIdsQuerySchema,
} from "@/lib/schemas/tax-id";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const parsed = listTaxIdsQuerySchema.safeParse({
    jurisdiction: url.searchParams.get("jurisdiction") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const items = await listTaxIdsForUser(session.userId, parsed.data);
    return NextResponse.json({ items });
  } catch (err) {
    if (err instanceof TaxIdStoreError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.code === "encryption_key_missing" ? 500 : 400 },
      );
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
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = addTaxIdSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const item = await addTaxId(
      { actorId: session.userId, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
      session.userId,
      parsed.data,
    );
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (err instanceof TaxIdStoreError) {
      if (err.code === "duplicate") {
        return NextResponse.json({ error: err.message, code: err.code }, { status: 409 });
      }
      if (err.code === "validation_failed") {
        return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
      }
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.code === "encryption_key_missing" ? 500 : 500 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
