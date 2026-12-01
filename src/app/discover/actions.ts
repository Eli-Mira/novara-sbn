"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { membership, notification, project, projectApplication, projectIdea, projectMember } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";

const schema = z.object({ message: z.string().trim().min(60).max(800) });

export async function applyToIdea(ideaId: string, formData: FormData) {
  const current = await requireOnboarded();
  const parsed = schema.safeParse({ message: formData.get("message") });
  if (!parsed.success) redirect("/discover?error=message");
  const ideas = await db.select().from(projectIdea).where(and(eq(projectIdea.id, ideaId), eq(projectIdea.visibility, "public"))).limit(1);
  if (!ideas[0]) redirect("/discover?error=notfound");
  const existing = await db.select({ id: projectApplication.id }).from(projectApplication).where(and(eq(projectApplication.ideaId, ideaId), eq(projectApplication.applicantId, current.user.id))).limit(1);
  if (existing.length > 0) redirect("/discover?error=already");
  const [application] = await db.insert(projectApplication).values({ ideaId, applicantId: current.user.id, message: parsed.data.message }).returning();
  await appendAuditEvent({ actorId: current.user.id, action: "application.created", entityType: "project_application", entityId: application.id, after: { ideaId } });
  redirect("/discover?applied=1");
}

function slugFor(title: string) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "project";
  return base + "-" + Math.random().toString(36).slice(2, 6);
}

export async function decideApplication(applicationId: string, decision: "accepted" | "declined") {
  const current = await requireOnboarded();
  const rows = await db.select({ application: projectApplication, idea: projectIdea }).from(projectApplication).innerJoin(projectIdea, eq(projectApplication.ideaId, projectIdea.id)).where(eq(projectApplication.id, applicationId)).limit(1);
  const row = rows[0];
  if (!row || row.idea.createdBy !== current.user.id) throw new Error("Application not found");
  if (row.application.status !== "pending") redirect("/ideas/" + row.idea.slug + "?error=decided");
  if (decision === "declined") {
    await db.update(projectApplication).set({ status: "declined", decidedAt: new Date() }).where(eq(projectApplication.id, applicationId));
    await db.insert(notification).values({ userId: row.application.applicantId, kind: "application", title: "A note about your application", body: row.idea.title + " was not the right fit this time. You can keep browsing.", href: "/discover" });
    await appendAuditEvent({ actorId: current.user.id, action: "application.declined", entityType: "project_application", entityId: applicationId, after: { ideaId: row.idea.id } });
    revalidatePath("/ideas/" + row.idea.slug);
    redirect("/ideas/" + row.idea.slug + "?decided=declined");
  }
  const existingProject = await db.select().from(project).where(eq(project.ideaId, row.idea.id)).limit(1);
  let projectRow = existingProject[0];
  if (!projectRow) {
    const studioRows = await db.select({ studioId: membership.studioId }).from(membership).where(eq(membership.userId, current.user.id)).limit(1);
    if (!studioRows[0]) redirect("/ideas/" + row.idea.slug + "?error=studio");
    [projectRow] = await db.insert(project).values({ ideaId: row.idea.id, studioId: studioRows[0].studioId, title: row.idea.title, slug: slugFor(row.idea.title), summary: row.idea.summary, category: row.idea.category, createdBy: current.user.id }).returning();
    await db.insert(projectMember).values({ projectId: projectRow.id, userId: current.user.id, role: "lead" }).onConflictDoNothing();
    await db.update(projectIdea).set({ status: "in_progress" }).where(eq(projectIdea.id, row.idea.id));
  }
  await db.insert(projectMember).values({ projectId: projectRow.id, userId: row.application.applicantId, role: "member" }).onConflictDoNothing();
  await db.update(projectApplication).set({ status: "accepted", decidedAt: new Date() }).where(eq(projectApplication.id, applicationId));
  await db.insert(notification).values({ userId: row.application.applicantId, kind: "application", title: "You joined " + row.idea.title, body: "A person accepted your note. The project is ready when you are.", href: "/projects/" + projectRow.id });
  await appendAuditEvent({ actorId: current.user.id, action: "application.accepted", entityType: "project_application", entityId: applicationId, after: { ideaId: row.idea.id, projectId: projectRow.id } });
  revalidatePath("/ideas/" + row.idea.slug);
  revalidatePath("/dashboard");
  redirect("/ideas/" + row.idea.slug + "?decided=accepted");
}
