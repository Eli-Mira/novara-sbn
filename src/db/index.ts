import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://postgres:sbn@localhost:55432/sbn";

const globalForDb = globalThis as unknown as {
  __sbnPool?: Pool;
};

export const pool =
  globalForDb.__sbnPool ??
  new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? undefined : { rejectUnauthorized: true },
  });

if (process.env.NODE_ENV !== "production") globalForDb.__sbnPool = pool;

export const db = drizzle(pool, { schema });
export type Database = typeof db;
