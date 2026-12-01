import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const envPath = resolve(process.cwd(), ".env.local");
try {
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
} catch {}

if (process.env.NODE_ENV === "production") throw new Error("Refusing to delete accounts in production from this script.");
const databaseUrl = process.env.DATABASE_URL ?? "";
const { assertLocalDatabaseUrl } = await import("../src/lib/local-db-guard");
assertLocalDatabaseUrl(databaseUrl, "Deletion rehearsal");
const email = process.argv.find((arg) => arg.startsWith("--email="))?.slice("--email=".length)?.trim().toLowerCase();
const confirmed = process.argv.includes("--confirm");
if (!email || !confirmed) throw new Error("Usage: npm run account:delete -- --email=student@example.test --confirm");

const { db } = await import("../src/db/index");
const { user } = await import("../src/db/schema");
const { eq } = await import("drizzle-orm");
const { deleteAccount } = await import("../src/lib/account-deletion");
const rows = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
if (!rows[0]) throw new Error("No account with that email in this database.");
const result = await deleteAccount(rows[0].id);
console.log(JSON.stringify(result, null, 2));
process.exit(result.storageFailures.length > 0 ? 1 : 0);