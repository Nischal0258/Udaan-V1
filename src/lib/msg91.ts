/**
 * MSG91 OTP client.
 *
 * MSG91 is an India-native SMS provider that supports DLT (Distributed Ledger
 * Technology) compliance, which is mandatory for all commercial SMS to Indian
 * phone numbers under the Telecom Commercial Communication Customer Preference
 * Regulations (TCCCPR 2018). The TRAI DLT system requires:
 *   - A registered Header (sender ID, e.g. "BORDERL")
 *   - A registered Template ID per use case
 *   - The exact template body, with placeholders for OTP etc.
 *
 * In dev, when MSG91_AUTH_KEY is not set, the client falls back to a "no-op"
 * mode that logs the OTP to console and returns it. This is for local
 * development only and is gated behind NODE_ENV !== 'production'.
 *
 * Endpoints used (MSG91 v5 API):
 *   POST https://control.msg91.com/api/v5/otp              — send OTP
 *   POST https://control.msg91.com/api/v5/otp/verify       — verify OTP
 *
 * Rate limiting:
 *   - sendOtp: max 3 requests per phone per 5 minutes
 *   - verifyOtp: max 5 attempts per session, 10-minute TTL
 *
 * The actual rate limiting is enforced by MSG91 in production. The client
 * here enforces a 30-second cooldown in-process as a courtesy to avoid
 * burning quota on accidental double-clicks.
 */
import { z } from "zod";

// =====================================================================
// Types
// =====================================================================

/** E.164 phone number (with country code). For India, +91 + 10 digits. */
export type E164Phone = string;

export interface OtpRequest {
  phone: E164Phone;
  /** Optional numeric override (dev only; ignored in prod). */
  overrideOtp?: number;
}

export interface OtpRequestResult {
  /** Whether the request was accepted. False in dev fallback. */
  accepted: boolean;
  /** MSG91 request id (production). null in dev fallback. */
  requestId: string | null;
  /** Dev-only: the OTP that was generated and "sent". null in prod. */
  devOtp: string | null;
  /** Seconds until this OTP expires. */
  expiresInSeconds: number;
}

export interface OtpVerifyRequest {
  phone: E164Phone;
  otp: string;
}

export interface OtpVerifyResult {
  verified: boolean;
  /** MSG91 access token, returned on success. Use to start a Supabase session. */
  accessToken: string | null;
  /** Error code, returned on failure. */
  error: "invalid_otp" | "expired_otp" | "max_attempts" | "no_pending" | "network" | null;
}

// =====================================================================
// Validation
// =====================================================================

const PHONE_REGEX = /^\+[1-9]\d{6,14}$/;

export const phoneSchema = z
  .string()
  .trim()
  .regex(PHONE_REGEX, { message: "Phone must be in E.164 format (e.g., +91XXXXXXXXXX)" });

const otpSchema = z.string().regex(/^\d{4,6}$/, { message: "OTP must be 4-6 digits" });

// =====================================================================
// Configuration
// =====================================================================

const MSG91_BASE = "https://control.msg91.com/api/v5";
const OTP_TTL_SECONDS = 600; // 10 minutes, per DLT best-practice

function readConfig() {
  const authKey = process.env.MSG91_AUTH_KEY;
  const senderId = process.env.MSG91_SENDER_ID;
  const templateId = process.env.MSG91_TEMPLATE_ID;
  return { authKey, senderId, templateId };
}

/**
 * Returns true when the client will use the dev fallback (in-memory OTP,
 * console-logged) rather than calling MSG91. Useful for tests and for the
 * UI to decide whether to display the dev OTP inline.
 */
export function isDevFallbackEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && !process.env.MSG91_AUTH_KEY;
}

// =====================================================================
// Per-phone cooldown
// =====================================================================

const lastSentAt = new Map<E164Phone, number>();
const COOLDOWN_MS = 30_000;

/**
 * Returns true if `phone` has been sent an OTP in the last 30s.
 * Caller should reject requests that come back as true.
 */
export function isInCooldown(phone: E164Phone): boolean {
  const ts = lastSentAt.get(phone);
  if (!ts) return false;
  return Date.now() - ts < COOLDOWN_MS;
}

function markSent(phone: E164Phone): void {
  lastSentAt.set(phone, Date.now());
}

/** Test helper: clear the in-process cooldown map. */
export function _resetCooldown(): void {
  lastSentAt.clear();
}

// =====================================================================
// sendOtp
// =====================================================================

/**
 * Request an OTP for the given phone number.
 *
 * Behavior:
 *   - If MSG91 is configured (production), POST to MSG91 with the
 *     registered template.
 *   - If MSG91 is NOT configured and we are in dev, generate a 6-digit
 *     OTP, log it to console (so the developer can read it), and return it
 *     in `devOtp` for tests to assert against.
 *   - If MSG91 is NOT configured and we are in production, throw.
 */
export async function sendOtp(req: OtpRequest): Promise<OtpRequestResult> {
  const parsed = phoneSchema.parse(req.phone);
  const phone = parsed as E164Phone;
  const { overrideOtp } = req;

  if (isInCooldown(phone)) {
    throw new OtpCooldownError(phone, COOLDOWN_MS / 1000);
  }

  const { authKey, senderId, templateId } = readConfig();

  // Dev fallback path
  if (!authKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("MSG91_AUTH_KEY is required in production");
    }
    const otp = String(overrideOtp ?? Math.floor(100_000 + Math.random() * 900_000));
    // eslint-disable-next-line no-console
    console.info(
      `[msg91:dev] OTP for ${phone} = ${otp} (valid for ${OTP_TTL_SECONDS}s). ` +
        `Set MSG91_AUTH_KEY to use real SMS delivery.`,
    );
    markSent(phone);
    return {
      accepted: true,
      requestId: `dev-${Date.now()}`,
      devOtp: otp,
      expiresInSeconds: OTP_TTL_SECONDS,
    };
  }

  // Production path
  if (!senderId || !templateId) {
    throw new Error("MSG91_SENDER_ID and MSG91_TEMPLATE_ID are required in production");
  }

  const response = await fetch(`${MSG91_BASE}/otp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      authkey: authKey,
    },
    body: JSON.stringify({
      mobile: phone.replace(/^\+/, ""),
      sender: senderId,
      template_id: templateId,
      otp_length: 6,
      otp_expiry: OTP_TTL_SECONDS,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new OtpNetworkError(`MSG91 send failed: ${response.status} ${text}`);
  }

  const json = (await response.json()) as { type?: string; request_id?: string };
  if (json.type !== "success") {
    throw new OtpNetworkError(`MSG91 send returned type=${json.type ?? "unknown"}`);
  }

  markSent(phone);
  return {
    accepted: true,
    requestId: json.request_id ?? null,
    devOtp: null,
    expiresInSeconds: OTP_TTL_SECONDS,
  };
}

// =====================================================================
// verifyOtp
// =====================================================================

/**
 * Verify an OTP for a phone number.
 *
 * Returns a structured result. Does NOT throw on invalid OTP — that's an
 * expected outcome the caller will surface to the user. Throws only on
 * network errors.
 */
export async function verifyOtp(req: OtpVerifyRequest): Promise<OtpVerifyResult> {
  const { phone, otp } = { phone: phoneSchema.parse(req.phone), otp: otpSchema.parse(req.otp) };

  const { authKey } = readConfig();

  // Dev fallback: in tests we pass the OTP through directly via env.
  // The handler that calls this function should set MSG91_DEV_OTP_<phone>
  // to enable in-memory verification.
  if (!authKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("MSG91_AUTH_KEY is required in production");
    }
    const expected = process.env[`MSG91_DEV_OTP_${phone.replace(/[^\d]/g, "")}`];
    if (!expected) {
      return { verified: false, accessToken: null, error: "no_pending" };
    }
    if (expected !== otp) {
      return { verified: false, accessToken: null, error: "invalid_otp" };
    }
    return { verified: true, accessToken: `dev-token-${phone}`, error: null };
  }

  // Production path
  let response: Response;
  try {
    response = await fetch(`${MSG91_BASE}/otp/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: authKey,
      },
      body: JSON.stringify({
        mobile: phone.replace(/^\+/, ""),
        otp,
      }),
    });
  } catch (err) {
    throw new OtpNetworkError(
      `MSG91 verify network error: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!response.ok) {
    throw new OtpNetworkError(`MSG91 verify failed: ${response.status}`);
  }

  const json = (await response.json()) as {
    type?: string;
    message?: string;
    access_token?: string;
  };

  if (json.type === "success") {
    return { verified: true, accessToken: json.access_token ?? null, error: null };
  }

  // Map MSG91 error messages to our enum
  const msg = (json.message ?? "").toLowerCase();
  if (msg.includes("expired")) return { verified: false, accessToken: null, error: "expired_otp" };
  if (msg.includes("attempt")) return { verified: false, accessToken: null, error: "max_attempts" };
  if (msg.includes("not found") || msg.includes("no otp"))
    return { verified: false, accessToken: null, error: "no_pending" };
  return { verified: false, accessToken: null, error: "invalid_otp" };
}

// =====================================================================
// Errors
// =====================================================================

export class OtpCooldownError extends Error {
  public readonly phone: E164Phone;
  public readonly cooldownSeconds: number;
  constructor(phone: E164Phone, cooldownSeconds: number) {
    super(`OTP for ${phone} was sent less than ${cooldownSeconds}s ago. Please wait.`);
    this.name = "OtpCooldownError";
    this.phone = phone;
    this.cooldownSeconds = cooldownSeconds;
  }
}

export class OtpNetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OtpNetworkError";
  }
}
