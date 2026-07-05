/**
 * Shared request helpers for API route handlers.
 */
import { headers } from "next/headers";

export function getRequestMeta(): { ipAddress: string | null; userAgent: string | null } {
  const h = headers();
  // x-forwarded-for is a comma-separated list; take the first
  const fwd = h.get("x-forwarded-for");
  const ipAddress = fwd ? fwd.split(",")[0]?.trim() ?? null : h.get("x-real-ip");
  const userAgent = h.get("user-agent");
  return { ipAddress: ipAddress ?? null, userAgent };
}
