import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { apiRateLimit } from "@/db/schema";

/**
 * Fixed-window limiter shared through Postgres, so limits survive a restart and
 * apply across every app instance. Callers pass a scoped key (action + user/IP).
 */
export async function allowRequest(key: string, limit: number, windowMs: number) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  return db.transaction(async (tx) => {
    await tx.insert(apiRateLimit).values({ key, count: 0, windowStart: now, expiresAt }).onConflictDoNothing();
    const rows = await tx.select().from(apiRateLimit).where(eq(apiRateLimit.key, key)).for("update");
    const row = rows[0];
    if (!row) return false;
    if (row.expiresAt.getTime() <= now.getTime()) {
      await tx.update(apiRateLimit).set({ count: 1, windowStart: now, expiresAt }).where(eq(apiRateLimit.key, key));
      return true;
    }
    if (row.count >= limit) return false;
    await tx.update(apiRateLimit).set({ count: row.count + 1 }).where(eq(apiRateLimit.key, key));
    return true;
  });
}

export async function enforceRateLimit(key: string, limit: number, windowMs: number) {
  if (!(await allowRequest(key, limit, windowMs))) throw new Error("Too many attempts. Wait a little, then try again.");
}
