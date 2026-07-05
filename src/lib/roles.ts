/**
 * Role helpers. Centralizes the source of truth for the user_role enum
 * (mirrored in src/lib/db.types.ts and the user_role PostgreSQL enum).
 *
 * Use these helpers instead of string literals throughout the codebase.
 * The compiler will catch typos; reviewers can grep for `isRole(` to find
 * every authorization check.
 */
import type { UserRole } from "@/lib/db.types";

export type { UserRole };

export const ALL_ROLES: readonly UserRole[] = ["student", "university_admin", "platform_admin"] as const;

export function isRole(value: unknown): value is UserRole {
  return typeof value === "string" && (ALL_ROLES as readonly string[]).includes(value);
}

export function assertRole(value: unknown): UserRole {
  if (!isRole(value)) {
    throw new Error(`Invalid role: ${String(value)}`);
  }
  return value;
}

/**
 * Returns true if `actor` is allowed to impersonate or act on behalf of
 * `target`. Currently the only role that can do this is `platform_admin`.
 * Students can only act on themselves.
 */
export function canActOn(actor: UserRole, target: UserRole): boolean {
  if (actor === "platform_admin") return true;
  return actor === target;
}

/**
 * Returns the default role assigned to a new signup. The auth flow is
 * student-only at MVP; admin roles are promoted out-of-band.
 */
export function defaultRoleForSignup(): UserRole {
  return "student";
}
