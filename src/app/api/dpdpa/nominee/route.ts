/**
 * GET  /api/dpdpa/nominee       — list the principal's nominees.
 * POST /api/dpdpa/nominee       — add a new nominee.
 * PATCH /api/dpdpa/nominee?id=X — update an existing nominee.
 * DELETE /api/dpdpa/nominee?id=X — remove a nominee.
 *
 * Auth: requires a valid session cookie. Cross-user access is denied
 * by RLS (the principal only sees their own nominees).
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionCookie } from "@/lib/auth";
import { nomineeCreateSchema, nomineeUpdateSchema } from "@/lib/schemas/dpdpa";
import {
  createNominee,
  listNominees,
  updateNominee,
  deleteNominee,
  DpdpaError,
} from "@/lib/dpdpa";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await listNominees(session.userId);
    return NextResponse.json(result, { status: 200 });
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
  const parsed = nomineeCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const result = await createNominee(session.userId, parsed.data, meta);
    return NextResponse.json(result, { status: 201 });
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

export async function PATCH(request: Request): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const nomineeId = url.searchParams.get("id");
  if (!nomineeId) {
    return NextResponse.json({ error: "Missing id query parameter" }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = nomineeUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const meta = getRequestMeta();
  try {
    const result = await updateNominee(session.userId, nomineeId, parsed.data, meta);
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    if (e instanceof DpdpaError) {
      const status = e.code === "empty_update" ? 400 : 500;
      return NextResponse.json({ error: e.message, code: e.code }, { status });
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal error" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const nomineeId = url.searchParams.get("id");
  if (!nomineeId) {
    return NextResponse.json({ error: "Missing id query parameter" }, { status: 400 });
  }
  const meta = getRequestMeta();
  try {
    const result = await deleteNominee(session.userId, nomineeId, meta);
    return NextResponse.json(result, { status: 200 });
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
