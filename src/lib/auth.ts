/**
 * Server-side auth helpers.
 *
 * The phone+OTP flow is:
 *   1. Client calls POST /api/auth/request-otp  -> server calls msg91.sendOtp
 *   2. Client calls POST /api/auth/verify-otp   -> server calls msg91.verifyOtp
 *      and issues a one-time otp_token (signed JWT) for the signup step
 *   3. Client calls POST /api/auth/signup       -> server validates otp_token,
 *      creates a Supabase auth.users row, records consents, sets session cookie
 *   4. Subsequent requests use the Supabase session cookie (handled by
 *      @supabase/ssr in WP-5, or @supabase/auth-helpers in this milestone)
 *
 * For this WP-3 deliverable we do the OTP round-trip with MSG91 (or dev
 * fallback) and create the user in Supabase. The session-cookie transport
 * is wired into a thin middleware in src/lib/auth.ts so route handlers can
 * call requireSession() to get the current user.
 */
import { createClient } from "@supabase/supabase-js";
import { getServiceClient } from "@/lib/db";
import { assertRole, defaultRoleForSignup } from "@/lib/roles";
import type { UserRole } from "@/lib/roles";
import { recordConsentBatch } from "@/lib/consent";
import type { SignupInput } from "@/lib/schemas/auth";
import type { User } from "@/lib/db.types";

export type { UserRole };

// =====================================================================
// Phone normalization
// =====================================================================

/** Strip all non-digit characters from a phone except a leading '+'. */
export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("+")) return `+${trimmed.slice(1).replace(/\D/g, "")}`;
  // Assume India if no country code
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return `+${digits}`;
}

// =====================================================================
// OTP token (short-lived JWT used to bind verify-otp -> signup)
// =====================================================================

/**
 * We use a simple HMAC-SHA256 signed JWT. The payload is `{ phone, iat, exp }`
 * with a 10-minute expiry. In production, swap this for a Supabase admin
 * call to `supabase.auth.admin.generateLink({ type: 'magiclink', ... })`
 * — but for MVP, the HMAC is fine and doesn't require network round-trips.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const OTP_TOKEN_TTL_SECONDS = 600;

function getOtpSecret(): string {
  const s = process.env.OTP_TOKEN_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) {
    throw new Error("OTP_TOKEN_SECRET (or SUPABASE_SERVICE_ROLE_KEY fallback) must be set");
  }
  return s;
}

function base64url(input: string | Buffer): string {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64url(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

export function issueOtpToken(phone: string): string {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const payload = { phone, iat: now, exp: now + OTP_TOKEN_TTL_SECONDS };
  const headerB64 = base64url(JSON.stringify(header));
  const payloadB64 = base64url(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;
  const sig = createHmac("sha256", getOtpSecret()).update(signingInput).digest();
  return `${signingInput}.${base64url(sig)}`;
}

export function verifyOtpToken(token: string): { phone: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const signingInput = `${headerB64}.${payloadB64}`;
  const expected = createHmac("sha256", getOtpSecret()).update(signingInput).digest();
  let provided: Buffer;
  try {
    provided = fromBase64url(sigB64);
  } catch {
    return null;
  }
  if (provided.length !== expected.length) return null;
  if (!timingSafeEqual(provided, expected)) return null;
  let payload: { phone: string; iat: number; exp: number };
  try {
    payload = JSON.parse(fromBase64url(payloadB64).toString("utf8"));
  } catch {
    return null;
  }
  if (typeof payload.phone !== "string") return null;
  if (Math.floor(Date.now() / 1000) >= payload.exp) return null;
  return { phone: payload.phone };
}

// =====================================================================
// Signup
// =====================================================================

export interface SignupResult {
  user: User;
  isNew: boolean;
  consentIds: string[];
}

/**
 * Complete signup. Idempotent: if a user with this phone already exists
 * and the otp_token matches their phone, the existing user is returned.
 *
 * Steps:
 *   1. Verify the otp_token (HMAC + expiry).
 *   2. Create a Supabase auth.users row with phone sign-in.
 *   3. Wait for the `handle_new_auth_user` trigger to create public.users.
 *   4. Update public.users with full_name, date_of_birth, role.
 *   5. Record all consent decisions in consent_records.
 *   6. Create an empty profile row.
 *   7. Audit log.
 */
export async function completeSignup(
  input: SignupInput,
  meta: { ipAddress?: string | null; userAgent?: string | null },
): Promise<SignupResult> {
  const tokenPayload = verifyOtpToken(input.otpToken);
  if (!tokenPayload) {
    throw new AuthError("OTP token is invalid or expired", "invalid_otp_token");
  }
  if (tokenPayload.phone !== input.phone) {
    throw new AuthError("OTP token phone does not match signup phone", "phone_mismatch");
  }

  const service = getServiceClient();

  // Check if a user with this phone already exists.
  const existing = await findUserByPhone(service, input.phone);
  if (existing) {
    if (existing.is_deleted) {
      throw new AuthError(
        "This account has been scheduled for deletion. Contact support to restore.",
        "account_deleted",
      );
    }
    // Idempotent: return existing user, skip re-consent.
    return { user: existing, isNew: false, consentIds: [] };
  }

  // Create Supabase auth.users row. We use the admin API to avoid
  // sending a magic link email. Phone is stored on the auth.users row.
  const { data: created, error: createErr } = await service.auth.admin.createUser({
    phone: input.phone,
    phone_confirm: true,
    user_metadata: {
      full_name: input.fullName,
      date_of_birth: input.dateOfBirth,
    },
  });
  if (createErr || !created?.user) {
    throw new AuthError(
      `Failed to create auth user: ${createErr?.message ?? "no user returned"}`,
      "auth_create_failed",
    );
  }

  const userId = created.user.id;
  const role: UserRole = defaultRoleForSignup();

  // The handle_new_auth_user trigger creates a public.users row, but it
  // does not set full_name, date_of_birth, or role. Do it explicitly.
  // Retry once if the trigger hasn't fired yet (race condition on fast runs).
  let publicUser: User | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    publicUser = await findUserById(service, userId);
    if (publicUser) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!publicUser) {
    throw new AuthError(
      "User was created in auth but not in public (trigger did not fire)",
      "trigger_missed",
    );
  }

  const { error: updateErr } = await service
    .from("users")
    .update({
      full_name: input.fullName || null,
      date_of_birth: input.dateOfBirth || null,
      role,
    })
    .eq("id", userId);

  if (updateErr) {
    throw new AuthError(`Failed to update user metadata: ${updateErr.message}`, "user_update_failed");
  }

  // Create empty profile row.
  const { error: profileErr } = await service
    .from("profiles")
    .insert({ user_id: userId });
  if (profileErr) {
    throw new AuthError(`Failed to create profile: ${profileErr.message}`, "profile_create_failed");
  }

  // Record all consent decisions if provided.
  let consentIds: string[] = [];
  if (input.consents && input.consents.length > 0 && input.policyVersion) {
    consentIds = await recordConsentBatch(
      userId,
      input.consents.map((c) => ({ purpose: c.purpose, granted: c.granted })),
      {
        policyVersion: input.policyVersion,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    );
  }

  // Audit log.
  await service.from("audit_log").insert({
    user_id: userId,
    action: "signup_completed",
    resource_type: "user",
    resource_id: userId,
    ip_address: meta.ipAddress ?? null,
    user_agent: meta.userAgent ?? null,
    metadata: {
      policy_version: input.policyVersion,
      consent_count: input.consents.length,
      consents_granted: input.consents.filter((c) => c.granted).length,
    },
  });

  const refreshed = await findUserById(service, userId);
  if (!refreshed) {
    throw new AuthError("User disappeared after signup", "user_missing");
  }
  return { user: refreshed, isNew: true, consentIds };
}

// =====================================================================
// Lookups
// =====================================================================

export async function findUserByPhone(
  client: ReturnType<typeof getServiceClient>,
  phone: string,
): Promise<User | null> {
  const { data, error } = await client.from("users").select("*").eq("phone", phone).maybeSingle();
  if (error) {
    throw new AuthError(`Failed to look up user by phone: ${error.message}`, "lookup_failed");
  }
  return data as User | null;
}

export async function findUserById(
  client: ReturnType<typeof getServiceClient>,
  id: string,
): Promise<User | null> {
  const { data, error } = await client.from("users").select("*").eq("id", id).maybeSingle();
  if (error) {
    throw new AuthError(`Failed to look up user by id: ${error.message}`, "lookup_failed");
  }
  return data as User | null;
}

// =====================================================================
// Session (cookie-based, used by route handlers in this milestone)
// =====================================================================

const SESSION_COOKIE = "bo_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  userId: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export function issueSessionCookie(userId: string, role: UserRole): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = { userId, role, iat: now, exp: now + SESSION_TTL_SECONDS };
  const headerB64 = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payloadB64 = base64url(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;
  const sig = createHmac("sha256", getOtpSecret()).update(signingInput).digest();
  return `${headerB64}.${payloadB64}.${base64url(sig)}`;
}

export function verifySessionCookie(cookie: string | undefined | null): SessionPayload | null {
  if (!cookie) return null;
  const parts = cookie.split(".");
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  const expected = createHmac("sha256", getOtpSecret()).update(`${h}.${p}`).digest();
  let provided: Buffer;
  try {
    provided = fromBase64url(s);
  } catch {
    return null;
  }
  if (provided.length !== expected.length) return null;
  if (!timingSafeEqual(provided, expected)) return null;
  let payload: SessionPayload;
  try {
    payload = JSON.parse(fromBase64url(p).toString("utf8"));
  } catch {
    return null;
  }
  if (Math.floor(Date.now() / 1000) >= payload.exp) return null;
  // Re-validate role to defend against future enum changes.
  try {
    payload.role = assertRole(payload.role);
  } catch {
    return null;
  }
  return payload;
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
export const SESSION_TTL = SESSION_TTL_SECONDS;

// =====================================================================
// Errors
// =====================================================================

export type AuthErrorCode =
  | "invalid_otp_token"
  | "phone_mismatch"
  | "auth_create_failed"
  | "trigger_missed"
  | "user_update_failed"
  | "profile_create_failed"
  | "lookup_failed"
  | "account_deleted"
  | "user_missing";

export class AuthError extends Error {
  public readonly code: AuthErrorCode;
  constructor(message: string, code: AuthErrorCode) {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

// =====================================================================
// Supabase per-request client (for API routes that want RLS-respecting queries)
// =====================================================================

/**
 * Build a Supabase client that respects the session cookie's user (RLS).
 * For server routes this is preferred over the service client. We use
 * a fresh anon-key client and just rely on RLS for the access checks.
 * (We could also wire up the official @supabase/ssr in WP-5 to do cookie
 * bridging automatically, but for WP-3 the simple model is sufficient.)
 */
export function getRlsClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required");
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
