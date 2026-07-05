/**
 * Supabase client wrappers.
 *
 * Use the appropriate client per context:
 *   - getBrowserClient()  — runs in the browser; uses the anon key, respects RLS.
 *   - getServiceClient()  — service-role client for admin operations, background jobs,
 *                           and migrations. Bypasses RLS. NEVER expose to the browser.
 *
 * Server-side per-request auth context (for API routes and server components) is
 * wired up in WP-3 once the auth flow is in place. For now, server code uses
 * the service client after doing authorization checks in application code.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function assertEnv(name: string, value: string | undefined): asserts value is string {
  if (!value) {
    throw new Error(
      `Missing required env var: ${name}. Check your .env.local against .env.example.`,
    );
  }
}

/** Client for the browser. Respects RLS based on the user's session. */
export function getBrowserClient(): SupabaseClient {
  assertEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);
  assertEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", SUPABASE_ANON_KEY);
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

/**
 * Service-role client. Bypasses RLS.
 *
 * Use only for:
 *   - Background jobs (e.g., generating opportunity embeddings)
 *   - Admin operations (with explicit authorization checks in code)
 *   - Migrations / seed scripts
 *
 * NEVER return data from this client directly to an end user without
 * applying authorization in application code.
 */
export function getServiceClient(): SupabaseClient {
  assertEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);
  assertEnv("SUPABASE_SERVICE_ROLE_KEY", SUPABASE_SERVICE_KEY);
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
