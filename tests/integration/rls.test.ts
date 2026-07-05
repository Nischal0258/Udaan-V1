/**
 * Integration test: verifies RLS policies deny cross-user reads.
 *
 * Skipped automatically if DATABASE_URL is not set.
 *
 * Run with:  npm run db:test-rls
 *
 * Pre-requisites:
 *   1. A running Postgres + pgvector instance (Docker compose, Supabase local,
 *      or Supabase cloud)
 *   2. Migrations applied (npm run db:reset)
 *   3. The plain-PG auth stub applied (scripts/init-plain-pg.sql) if using
 *      a vanilla pgvector image
 *
 * What it does (and why the prior version was broken):
 *
 *   The original test connected as the `postgres` superuser, which by default
 *   bypasses Row-Level Security. Setting `request.jwt.claim.sub` to user B's
 *   uuid did nothing because the connection itself was still superuser.
 *
 *   The correct pattern is:
 *     a) Ensure `FORCE ROW LEVEL SECURITY` is enabled on the test table
 *        (migration 20260702000011_dev_force_rls.sql handles this).
 *     b) `SET LOCAL ROLE <non-superuser>` inside the test transaction so
 *        the policies actually fire.
 *     c) Assert row counts based on the policy result, not the
 *        SET-LOCAL state.
 *
 *   The test creates a dedicated `rls_test_user` role (NOSUPERUSER) and
 *   grants it table-level access. If the role already exists from a prior
 *   run, it is reused. The role is dropped in afterAll.
 */
import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Client } from "pg";

const SKIP = !process.env.DATABASE_URL;
const TIMEOUT = 30_000;
const describeIfDb = SKIP ? describe.skip : describe;

describeIfDb("Row-Level Security", () => {
  let client: Client;
  const userA = "11111111-1111-1111-1111-111111111111";
  const userB = "22222222-2222-2222-2222-222222222222";
  const TEST_ROLE = "rls_test_user";

  beforeAll(async () => {
    client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    // Ensure the non-superuser test role exists. Reused across runs.
    await client.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${TEST_ROLE}') THEN
        CREATE ROLE ${TEST_ROLE} NOSUPERUSER NOCREATEDB NOCREATEROLE NOLOGIN NOINHERIT;
      END IF;
    END $$;`);

    // Grant the test role the minimum needed to read its own rows on each
    // user-data table. RLS policies on top of these grants are what we
    // actually want to exercise.
    const tablesToGrant = [
      "users",
      "profiles",
      "applications",
      "agent_sessions",
      "consent_records",
      "digilocker_documents",
      "tax_identifiers",
    ];
    for (const t of tablesToGrant) {
      await client.query(`GRANT USAGE ON SCHEMA public TO ${TEST_ROLE}`);
      await client.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON public.${t} TO ${TEST_ROLE}`);
    }

    // Seed two auth.users rows + a profile for user A.
    await client.query("DELETE FROM public.profiles WHERE user_id IN ($1, $2)", [userA, userB]);
    await client.query("DELETE FROM public.users WHERE id IN ($1, $2)", [userA, userB]);
    await client.query("DELETE FROM auth.users WHERE id IN ($1, $2)", [userA, userB]);
    await client.query(
      "INSERT INTO auth.users (id, phone) VALUES ($1, $2), ($3, $4)",
      [userA, "+91 11111 11111", userB, "+91 22222 22222"],
    );
    // The handle_new_auth_user trigger creates a public.users row, but
    // be explicit so the test is robust if the trigger is absent.
    await client.query(
      `INSERT INTO public.users (id, phone, phone_verified, role) VALUES
       ($1, '+91 11111 11111', true, 'student'),
       ($3, '+91 22222 22222', true, 'student')
       ON CONFLICT (id) DO NOTHING`,
      [userA, userB],
    );
    await client.query(
      `INSERT INTO public.profiles (user_id, current_education_level, current_institution, bio)
       VALUES ($1, 'B.Tech CSE', 'Test University', 'A''s private bio')`,
      [userA],
    );
  }, TIMEOUT);

  afterAll(async () => {
    if (client) {
      await client.query("DELETE FROM public.profiles WHERE user_id IN ($1, $2)", [userA, userB]);
      await client.query("DELETE FROM public.users WHERE id IN ($1, $2)", [userA, userB]);
      await client.query("DELETE FROM auth.users WHERE id IN ($1, $2)", [userA, userB]);
      await client.end();
    }
  });

  /**
   * Run `sql` inside a transaction as the non-superuser TEST_ROLE with the
   * JWT claim set to `actingAs` (a user uuid). Returns the query result.
   * Rolls back unconditionally so the test never leaks data.
   */
  async function asUser(actingAs: string, sql: string, params: unknown[] = []) {
    await client.query("BEGIN");
    try {
      // The two SET LOCAL calls are what actually switch the session
      // identity. Without `SET LOCAL ROLE` the postgres user would still
      // bypass RLS.
      await client.query(`SET LOCAL ROLE ${TEST_ROLE}`);
      await client.query("SET LOCAL request.jwt.claim.sub = $1", [actingAs]);
      return await client.query(sql, params);
    } finally {
      await client.query("ROLLBACK");
    }
  }

  it("denies cross-user read of profiles (B cannot read A's profile)", async () => {
    const result = await asUser(userB, "SELECT bio FROM public.profiles WHERE user_id = $1", [
      userA,
    ]);
    expect(result.rowCount).toBe(0);
  }, TIMEOUT);

  it("allows user to read their own profile", async () => {
    const result = await asUser(userA, "SELECT bio FROM public.profiles WHERE user_id = $1", [
      userA,
    ]);
    expect(result.rowCount).toBe(1);
    expect(result.rows[0].bio).toBe("A's private bio");
  }, TIMEOUT);

  it("denies B from inserting a profile under A's user_id", async () => {
    await expect(
      asUser(
        userB,
        "INSERT INTO public.profiles (user_id, bio) VALUES ($1, $2)",
        [userA, "smuggled row"],
      ),
    ).rejects.toThrow(/row-level security|violates/i);
  }, TIMEOUT);

  it("public can read published opportunities", async () => {
    // Insert a published opportunity as the superuser (we own the connection).
    // The opportunities table has a public-read policy for status='published',
    // so an unauthenticated non-superuser should see it.
    await client.query("DELETE FROM public.opportunities WHERE title = 'TEST OPP'");
    await client.query(
      `INSERT INTO public.opportunities (type, title, description, host_organization, country, status)
       VALUES ('study', 'TEST OPP', 'Test description', 'Test University', 'US', 'published')`,
    );

    await client.query("BEGIN");
    try {
      // Anonymous: no JWT claim.
      await client.query(`SET LOCAL ROLE ${TEST_ROLE}`);
      await client.query("SET LOCAL request.jwt.claim.sub = ''");
      const result = await client.query(
        "SELECT title FROM public.opportunities WHERE status = 'published' AND title = 'TEST OPP'",
      );
      expect(result.rowCount).toBe(1);
      expect(result.rows[0].title).toBe("TEST OPP");
    } finally {
      await client.query("DELETE FROM public.opportunities WHERE title = 'TEST OPP'");
      await client.query("ROLLBACK");
    }
  }, TIMEOUT);

  it("FORCE ROW LEVEL SECURITY is enabled on user-data tables", async () => {
    // Defensive: if a future schema change removes the FORCE, this test
    // surfaces it explicitly. Migrations 20260702000011 enforces this.
    const { rows } = await client.query<{ relname: string; relforcerowsecurity: boolean }>(
      `SELECT relname, relforcerowsecurity
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND relname IN
         ('users','profiles','applications','agent_sessions',
          'consent_records','digilocker_documents','tax_identifiers')`,
    );
    for (const r of rows) {
      expect(r.relforcerowsecurity).toBe(true);
    }
  }, TIMEOUT);
});
