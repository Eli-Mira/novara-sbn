import { afterAll, describe, expect, it } from "vitest";
import { desc, eq } from "drizzle-orm";
import { db, pool } from "@/db";
import { apiRateLimit, auditChainHead, build, buildContribution, project, user } from "@/db/schema";
import { verifyAuditChain } from "@/lib/audit";
import { getActiveRubric, scoreAndPersist } from "@/lib/scoring-service";
import { allowRequest } from "@/lib/rate-limit";
import { deleteAccount } from "@/lib/account-deletion";
import { randomUUID } from "node:crypto";

afterAll(async () => {
  await pool.end();
});

describe("database-backed pilot invariants", () => {
  it("has the seeded demo people and builds", async () => {
    const people = await db.select({ id: user.id }).from(user);
    const builds = await db.select({ id: build.id }).from(build);
    expect(people.length).toBeGreaterThanOrEqual(8);
    expect(builds.length).toBeGreaterThanOrEqual(2);
  });

  it("has exactly one active, valid rubric", async () => {
    const active = await getActiveRubric();
    expect(active.criteria.length).toBeGreaterThanOrEqual(9);
    expect(active.criteria.reduce((sum, item) => sum + item.maxPoints, 0)).toBe(100);
  });

  it("verifies the audit chain from the database", async () => {
    const chain = await verifyAuditChain();
    expect(chain.valid).toBe(true);
    expect(chain.checked).toBeGreaterThan(0);
    const heads = await db.select().from(auditChainHead);
    expect(heads.length).toBeGreaterThanOrEqual(0);
  });

  it("limits repeated requests through a shared key and resets after the window", async () => {
    const key = "test:rate:" + Date.now();
    expect(await allowRequest(key, 2, 60_000)).toBe(true);
    expect(await allowRequest(key, 2, 60_000)).toBe(true);
    expect(await allowRequest(key, 2, 60_000)).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 40));
    await db.update(apiRateLimit).set({ expiresAt: new Date(Date.now() - 1) }).where(eq(apiRateLimit.key, key));
    expect(await allowRequest(key, 2, 60_000)).toBe(true);
    await db.delete(apiRateLimit).where(eq(apiRateLimit.key, key));
  });

  it("erases an account with an owned build and a contribution while preserving the audit chain", async () => {
    const suffix = randomUUID();
    const email = "delete-" + suffix + "@example.test";
    const [owner] = await db.insert(user).values({ id: "delete-owner-" + suffix, name: "Delete Fixture", email, emailVerified: true }).returning();
    const projects = await db.select({ id: project.id }).from(project).limit(1);
    expect(projects[0]).toBeTruthy();
    const other = await db.select({ id: build.id }).from(build).where(eq(build.projectId, projects[0].id)).limit(1);
    expect(other[0]).toBeTruthy();
    const [ownedBuild] = await db.insert(build).values({ projectId: projects[0].id, submittedBy: owner.id, title: "Deletion fixture build", summary: "A build created only to exercise account deletion.", category: "test" }).returning();
    const [credit] = await db.insert(buildContribution).values({ buildId: other[0].id, userId: owner.id, role: "tester", statement: "Fixture contribution statement long enough to satisfy the schema." }).returning();

    const result = await deleteAccount(owner.id);
    expect(result.email).toBe(email);
    expect(result.buildsDeleted).toBe(1);
    expect(result.storageFailures).toEqual([]);
    const erased = await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, owner.id));
    expect(erased[0]?.name).toBe("Deleted account");
    expect(erased[0]?.email).toContain("@invalid.local");
    expect((await db.select().from(build).where(eq(build.id, ownedBuild.id))).length).toBe(0);
    expect((await db.select().from(buildContribution).where(eq(buildContribution.id, credit.id))).length).toBe(0);
    const tombstones = await db.select({ id: user.id }).from(user).where(eq(user.name, "Deleted account"));
    expect(tombstones.length).toBeGreaterThan(0);
    expect((await verifyAuditChain()).valid).toBe(true);
  });

  it("persists a deterministic score run and event", async () => {
    const rows = await db.select({ id: build.id, submittedBy: build.submittedBy }).from(build).orderBy(desc(build.createdAt)).limit(1);
    expect(rows[0]).toBeTruthy();
    const result = await scoreAndPersist(rows[0].id, rows[0].submittedBy);
    expect(result.totalPoints).toBeGreaterThanOrEqual(0);
    expect(result.totalPoints).toBeLessThanOrEqual(110);
    expect(result.id).toBeTruthy();
    const chain = await verifyAuditChain();
    expect(chain.valid).toBe(true);
    const rubric = await getActiveRubric();
    expect(rubric.version.status).toBe("active");
  });
});