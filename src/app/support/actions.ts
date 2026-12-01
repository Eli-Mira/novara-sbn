"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminCapability, build, notification, scoreEvent, supportCase, supportUpdate } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";

const createSchema = z.object({ kind: z.enum(["score_question", "appeal", "accessibility", "safety", "account", "other"]), summary: z.string().trim().min(40).max(2000), scoreEventId: z.string().optional() });

export async function createSupportCase(formData: FormData) {
  const current = await requireOnboarded();
  const parsed = createSchema.safeParse({ kind: formData.get("kind"), summary: formData.get("summary"), scoreEventId: formData.get("scoreEventId") || undefined });
  if (!parsed.success) redirect("/support/new?error=fields");
  let scoreId: string | null = null;
  if (parsed.data.scoreEventId) {
    const rows = await db.select({ id: scoreEvent.id }).from(scoreEvent).innerJoin(build, eq(scoreEvent.buildId, build.id)).where(and(eq(scoreEvent.id, parsed.data.scoreEventId), eq(build.submittedBy, current.user.id))).limit(1);
    if (!rows[0]) redirect("/support/new?error=score");
    scoreId = rows[0].id;
  }
  const [created] = await db.insert(supportCase).values({ subjectUserId: current.user.id, openedBy: current.user.id, kind: parsed.data.kind, summary: parsed.data.summary, scoreEventId: scoreId, accessScope: scoreId ? "score_and_build" : "account" }).returning();
  await appendAuditEvent({ actorId: current.user.id, action: "support.opened", entityType: "support_case", entityId: created.id, after: { kind: created.kind } });
  const supporters = await db.select({ userId: adminCapability.userId }).from(adminCapability).where(eq(adminCapability.capability, "support.access"));
  if (supporters.length > 0) {
    await db.insert(notification).values(supporters.map((row) => ({ userId: row.userId, kind: "support_opened", title: "A new support note is waiting", body: "No automatic action. A person should read it.", href: "/support/" + created.id })));
  }
  redirect("/support/" + created.id + "?opened=1");
}

export async function addSupportUpdate(caseId: string, formData: FormData) {
  const current = await requireOnboarded();
  const rows = await db.select().from(supportCase).where(eq(supportCase.id, caseId)).limit(1);
  const item = rows[0];
  if (!item) throw new Error("Not found");
  const canSupport = current.capabilities.includes("support.access");
  if (item.subjectUserId !== current.user.id && item.openedBy !== current.user.id && !canSupport) throw new Error("Not allowed");
  const parsed = z.object({ body: z.string().trim().min(2).max(2000), internal: z.boolean() }).safeParse({ body: formData.get("body"), internal: formData.get("internal") === "on" && canSupport });
  if (!parsed.success) throw new Error("Write an update first.");
  await db.insert(supportUpdate).values({ caseId, authorId: current.user.id, body: parsed.data.body, internal: parsed.data.internal });
  await appendAuditEvent({ actorId: current.user.id, action: "support.updated", entityType: "support_case", entityId: caseId, after: { internal: parsed.data.internal } });
  revalidatePath("/support/" + caseId);
  revalidatePath("/admin/support/" + caseId);
}

export async function setSupportStatus(caseId: string, formData: FormData) {
  const current = await requireOnboarded();
  if (!current.capabilities.includes("support.access")) throw new Error("Not allowed");
  const status = z.enum(["open", "waiting_on_student", "waiting_on_team", "resolved", "closed"]).safeParse(formData.get("status"));
  if (!status.success) throw new Error("Invalid status");
  await db.update(supportCase).set({ status: status.data, resolvedAt: ["resolved", "closed"].includes(status.data) ? new Date() : null }).where(eq(supportCase.id, caseId));
  await appendAuditEvent({ actorId: current.user.id, action: "support.status_changed", entityType: "support_case", entityId: caseId, after: { status: status.data } });
  revalidatePath("/admin/support/" + caseId);
  revalidatePath("/support/" + caseId);
}