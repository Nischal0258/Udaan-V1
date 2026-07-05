/**
 * Apply all migrations in order to a target database.
 *
 * Usage:  DATABASE_URL=postgresql://... npm run db:reset
 *
 * Reads from supabase/migrations/ in filename order and applies each in its
 * own transaction. On Supabase, the first migration creates extensions and
 * enums; the auth.users reference is satisfied by Supabase's auth schema.
 *
 * On plain Postgres (Docker compose path), auth.users is missing. Use the
 * `scripts/init-plain-pg.sql` script first to stub the auth schema.
 */
import "dotenv/config";
import { promises as fs } from "node:fs";
import path from "node:path";
import { Client } from "pg";

const MIGRATIONS_DIR = path.resolve(__dirname, "..", "supabase", "migrations");

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("[FAIL] DATABASE_URL is not set. Example:");
    console.error("       DATABASE_URL=postgresql://postgres:postgres@localhost:54322/borderless npm run db:reset");
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  const files = (await fs.readdir(MIGRATIONS_DIR))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  console.info(`[INFO] Applying ${files.length} migration(s) to ${databaseUrl.replace(/:[^:@]+@/, ":***@")}`);

  for (const file of files) {
    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    process.stdout.write(`[....] ${file} `);
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("COMMIT");
      console.info("\r[ OK ] " + file);
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      console.info("\r[FAIL] " + file);
      const msg = err instanceof Error ? err.message : String(err);
      console.error("       " + msg.split("\n").join("\n       "));
      await client.end();
      process.exit(1);
    }
  }

  await client.end();
  console.info("\n[PASS] All migrations applied.");
}

main();
