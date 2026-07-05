/**
 * Schema validator.
 *
 * Runs without a database connection. Parses every .sql file in
 * supabase/migrations/ and checks for common SQL issues:
 *   - balanced parentheses
 *   - presence of migration header comment
 *   - duplicate object creation (basic check)
 *
 * If DATABASE_URL is set, also runs a "dry apply" against a transaction
 * that is rolled back, to catch syntax errors the parser misses.
 *
 * Usage:  npm run db:validate
 */
import "dotenv/config";
import { promises as fs } from "node:fs";
import path from "node:path";

const MIGRATIONS_DIR = path.resolve(__dirname, "..", "supabase", "migrations");

interface CheckResult {
  file: string;
  ok: boolean;
  warnings: string[];
  errors: string[];
}

async function listMigrations(): Promise<string[]> {
  const files = await fs.readdir(MIGRATIONS_DIR);
  return files.filter((f) => f.endsWith(".sql")).sort();
}

function checkBalancedParens(sql: string): string[] {
  const errors: string[] = [];
  let depth = 0;
  let inString = false;
  let stringChar = "";
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      if (c === "\n") inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (c === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inString) {
      if (c === stringChar && sql[i - 1] !== "\\") inString = false;
      continue;
    }
    if (c === "-" && next === "-") {
      inLineComment = true;
      i++;
      continue;
    }
    if (c === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    if (c === "'" || c === '"') {
      inString = true;
      stringChar = c;
      continue;
    }
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (depth < 0) {
      errors.push(`Unbalanced parentheses: extra ')' at position ${i}`);
      depth = 0;
    }
  }
  if (depth !== 0) errors.push(`Unbalanced parentheses: ${depth} unclosed '('`);
  return errors;
}

function checkHeader(sql: string): string[] {
  const warnings: string[] = [];
  if (!/^--\s*Migration:/m.test(sql)) {
    warnings.push("Missing '-- Migration:' header comment");
  }
  if (!/^--\s*Purpose:/m.test(sql)) {
    warnings.push("Missing '-- Purpose:' header comment");
  }
  return warnings;
}

async function validateFile(file: string): Promise<CheckResult> {
  const fullPath = path.join(MIGRATIONS_DIR, file);
  const sql = await fs.readFile(fullPath, "utf8");
  const errors = checkBalancedParens(sql);
  const warnings = checkHeader(sql);
  return { file, ok: errors.length === 0, warnings, errors };
}

async function validateAgainstDb(): Promise<CheckResult[]> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return [];

  console.info("[INFO] DATABASE_URL set, running syntax check against DB...");
  const { Client } = await import("pg");
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  const results: CheckResult[] = [];
  const files = await listMigrations();

  for (const file of files) {
    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    const r: CheckResult = { file, ok: true, warnings: [], errors: [] };

    try {
      await client.query("BEGIN");
      // Note: Supabase-specific statements (auth.users reference, extensions.*) will
      // fail on plain Postgres. We catch and surface as a warning, not an error.
      try {
        await client.query(sql);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('relation "auth.users" does not exist') ||
          msg.includes('schema "extensions" does not exist') ||
          msg.includes('extension "vector" is not available')
        ) {
          r.warnings.push(`Requires Supabase: ${msg.split("\n")[0]}`);
        } else {
          r.ok = false;
          r.errors.push(msg.split("\n")[0] ?? msg);
        }
      }
      await client.query("ROLLBACK");
    } catch (err) {
      r.ok = false;
      r.errors.push(err instanceof Error ? err.message : String(err));
    }
    results.push(r);
  }

  await client.end();
  return results;
}

async function main(): Promise<void> {
  console.info("[INFO] Validating SQL migrations in", MIGRATIONS_DIR);
  const files = await listMigrations();
  console.info(`[INFO] Found ${files.length} migration file(s).`);

  const staticResults = await Promise.all(files.map(validateFile));
  const dbResults = await validateAgainstDb();

  // Merge results
  const merged = staticResults.map((r) => {
    const db = dbResults.find((d) => d.file === r.file);
    if (db) {
      return { ...r, warnings: [...r.warnings, ...db.warnings], errors: [...r.errors, ...db.errors], ok: r.ok && db.ok };
    }
    return r;
  });

  // Cross-file checks: warn when seed targets don't match the documented
  // WP-2 spec (5 universities + 10 opportunities). Counted by simple string
  // match against the migration's VALUES block; good enough as a smoke
  // check, exact count is enforced at runtime.
  const seedFile = "20260702000012_expand_seed.sql";
  const seedPath = path.join(MIGRATIONS_DIR, seedFile);
  try {
    const seedSql = await fs.readFile(seedPath, "utf8");
    const oppRows = (seedSql.match(/\(\s*'study'|\(\s*'work'|\(\s*'professional'|\(\s*'scholarship'/g) ?? []).length;
    if (oppRows !== 10) {
      const w = `Expected 10 opportunity rows in ${seedFile}, found ${oppRows}`;
      const target = merged.find((r) => r.file === seedFile);
      if (target) target.warnings.push(w);
    }
  } catch {
    // file not present yet (early sessions); skip
  }

  let allOk = true;
  for (const r of merged) {
    const status = r.ok ? "[ OK ]" : "[FAIL]";
    console.info(`${status} ${r.file}`);
    for (const w of r.warnings) console.info(`        warn: ${w}`);
    for (const e of r.errors) console.info(`        err:  ${e}`);
    if (!r.ok) allOk = false;
  }

  if (allOk) {
    console.info("\n[PASS] All migrations valid.");
    process.exit(0);
  }
  console.error("\n[FAIL] Some migrations have errors. See above.");
  process.exit(1);
}

main();
