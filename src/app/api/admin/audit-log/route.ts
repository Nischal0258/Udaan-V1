/**
 * GET /api/admin/audit-log
 *
 * Query params:
 *   - userId  (string, optional) — filter to a single user
 *   - action  (string, optional) — exact-match on action
 *   - from    (ISO date, optional)
 *   - to      (ISO date, optional)
 *   - limit   (int, optional, default 100, max 500)
 *   - offset  (int, optional, default 0)
 *
 * Auth: platform_admin only. RLS on the audit_log table would also
 * enforce this, but we check the role explicitly so the error
 * message is friendly.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
  findUserById,
} from "@/lib/auth";
import { getServiceClient } from "@/lib/db";
import type { AuditLogEntry } from "@/lib/db.types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await findUserById(getServiceClient(), session.userId);
  if (!user || user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const userId = url.searchParams.get("userId");
  const action = url.searchParams.get("action");
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const limit = Math.min(
    500,
    Math.max(1, Number(url.searchParams.get("limit") ?? 100) || 100),
  );
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);

  const client = getServiceClient();
  let q = client
    .from("audit_log")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (userId) q = q.eq("user_id", userId);
  if (action) q = q.eq("action", action);
  if (from) q = q.gte("created_at", from);
  if (to) q = q.lte("created_at", to);

  const { data, error, count } = await q;
  if (error) {
    return NextResponse.json(
      { error: "Failed to read audit log", details: error.message },
      { status: 500 },
    );
  }
  return NextResponse.json(
    {
      items: (data ?? []) as AuditLogEntry[],
      total: count ?? data?.length ?? 0,
      limit,
      offset,
    },
    { status: 200 },
  );
}
