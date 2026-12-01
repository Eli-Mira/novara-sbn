"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { membership, studio } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";

export async function joinStudio(studioId: string) {
  const current = await requireOnboarded();
  const rows = await db.select().from(studio).where(eq(studio.id, studioId)).limit(1);
  if (!rows[0]) redirect("/discover?error=notfound");
  const existing = await db.select({ id: membership.id, status: membership.status }).from(membership).where(and(eq(membership.studioId, studioId), eq(membership.userId, current.user.id))).limit(1);
  if (existing[0]?.status === "active") redirect("/studios/" + rows[0].slug);
  if (existing[0]?.status === "pending") redirect("/studios/" + rows[0].slug + "?requested=1");
  await db.insert(membership).values({ studioId, userId: current.user.id, role: "member", status: "pending" });
  await appendAuditEvent({ actorId: current.user.id, action: "membership.requested", entityType: "studio", entityId: studioId, after: { role: "member", status: "pending" } });
  redirect("/studios/" + rows[0].slug + "?requested=1");
}

export async function approveMembership(studioId: string, userId: string) {
  const current = await requireOnboarded();
  const rows = await db.select({ createdBy: studio.createdBy, slug: studio.slug }).from(studio).where(eq(studio.id, studioId)).limit(1);
  if (!rows[0] || rows[0].createdBy !== current.user.id) throw new Error("Only the studio owner can approve members.");
  const updated = await db.update(membership).set({ status: "active" }).where(and(eq(membership.studioId, studioId), eq(membership.userId, userId), eq(membership.status, "pending"))).returning({ id: membership.id });
  if (!updated[0]) throw new Error("That request is no longer pending.");
  await appendAuditEvent({ actorId: current.user.id, action: "membership.approved", entityType: "studio", entityId: studioId, after: { userId } });
  revalidatePath("/studios/" + rows[0].slug);
  redirect("/studios/" + rows[0].slug + "?approved=1");
}

export async function declineMembership(studioId: string, userId: string) {
  const current = await requireOnboarded();
  const rows = await db.select({ createdBy: studio.createdBy, slug: studio.slug }).from(studio).where(eq(studio.id, studioId)).limit(1);
  if (!rows[0] || rows[0].createdBy !== current.user.id) throw new Error("Only the studio owner can decline members.");
  await db.delete(membership).where(and(eq(membership.studioId, studioId), eq(membership.userId, userId), eq(membership.status, "pending")));
  await appendAuditEvent({ actorId: current.user.id, action: "membership.declined", entityType: "studio", entityId: studioId, after: { userId } });
  revalidatePath("/studios/" + rows[0].slug);
  redirect("/studios/" + rows[0].slug + "?declined=1");
}