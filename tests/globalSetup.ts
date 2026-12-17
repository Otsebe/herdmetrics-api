import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { testDatabaseUrl } from "./env";

/** Rebuilds the test database from the real migration files. */
export default async function globalSetup() {
  if (!new URL(testDatabaseUrl).pathname.endsWith("_test")) {
    throw new Error("The tests erase their database, so its name must end in _test");
  }
  const client = new Client({ connectionString: testDatabaseUrl });
  await client.connect();
  await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  const dir = join(__dirname, "../prisma/migrations");
  const migrations = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const name of migrations) {
    await client.query(readFileSync(join(dir, name, "migration.sql"), "utf8"));
  }
  await client.end();
}
