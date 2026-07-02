import { neon } from "@neondatabase/serverless";
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

async function loadLocalEnv() {
  const envPath = path.join(process.cwd(), ".env.local");

  try {
    const contents = await fs.readFile(envPath, "utf8");

    for (const line of contents.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const equalsIndex = trimmed.indexOf("=");
      if (equalsIndex === -1) continue;

      const key = trimmed.slice(0, equalsIndex).trim();
      const rawValue = trimmed.slice(equalsIndex + 1).trim();
      const value = rawValue.replace(/^(["'])(.*)\1$/, "$2");

      process.env[key] ??= value;
    }
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return;
    }

    throw error;
  }
}

await loadLocalEnv();

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error("DATABASE_URL is not configured.");
  process.exit(1);
}

const migrationsDir = path.join(process.cwd(), "migrations");
const sql = neon(databaseUrl);

function splitStatements(fileContents) {
  return fileContents
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function ensureMigrationsTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

async function hasMigration(version) {
  const rows = await sql`SELECT version FROM schema_migrations WHERE version = ${version}`;
  return rows.length > 0;
}

async function applyMigration(fileName) {
  const version = fileName.replace(/\.sql$/, "");

  if (await hasMigration(version)) {
    console.log(`Skipping ${version}; already applied.`);
    return;
  }

  const filePath = path.join(migrationsDir, fileName);
  const contents = await fs.readFile(filePath, "utf8");
  const statements = splitStatements(contents);

  console.log(`Applying ${version} (${statements.length} statements)...`);

  for (const statement of statements) {
    await sql.query(statement);
  }

  await sql`INSERT INTO schema_migrations (version) VALUES (${version})`;
  console.log(`Applied ${version}.`);
}

async function main() {
  await ensureMigrationsTable();
  const files = (await fs.readdir(migrationsDir))
    .filter((file) => /^\d+_.+\.sql$/.test(file))
    .sort();

  for (const file of files) {
    await applyMigration(file);
  }

  console.log("Database migrations complete.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});