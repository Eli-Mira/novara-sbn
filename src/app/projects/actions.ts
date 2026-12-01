"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cadenceEntry, milestone, projectMember, task, taskComment, taskEvent } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";
import { enforceRateLimit } from "@/lib/rate-limit";

async function memberOf(projectId: string, userId: string) {
  const rows = await db.select({ id: projectMember.id, role: projectMember.role }).from(projectMember).where(and(eq(projectMember.projectId, projectId), eq(projectMember.userId, userId))).limit(1);
  return rows[0] ?? null;
}

const taskSchema = z.object({
  title: z.string().trim().min(4).max(160),
  description: z.string().trim().min(5).max(1200),
  priority: z.enum(["low", "medium", "high"]),
  dueAt: z.string().optional(),
  milestoneId: z.string().optional(),
});

export async function createTask(projectId: string, formData: FormData) {
  const current = await requireOnboarded();
  await enforceRateLimit("task:create:" + current.user.id, 50, 24 * 60 * 60 * 1000);
  const membership = await memberOf(projectId, current.user.id);
  if (!membership) throw new Error("Not a project member");
  const parsed = taskSchema.safeParse({
    title: formData.get("title"), description: formData.get("description"), priority: formData.get("priority"), dueAt: formData.get("dueAt"), milestoneId: formData.get("milestoneId"),
  });
  if (!parsed.success) throw new Error("Check the task fields.");
  let milestoneId: string | null = null;
  if (parsed.data.milestoneId) {
    const milestoneRow = await db.select({ id: milestone.id }).from(milestone).where(and(eq(milestone.id, parsed.data.milestoneId), eq(milestone.projectId, projectId))).limit(1);
    if (!milestoneRow[0]) throw new Error("That milestone belongs to another project.");
    milestoneId = milestoneRow[0].id;
  }
  const [created] = await db.insert(task).values({
    projectId, title: parsed.data.title, description: parsed.data.description, priority: parsed.data.priority,
    dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
    milestoneId, assigneeId: current.user.id, createdBy: current.user.id,
  }).returning();
  await appendAuditEvent({ actorId: current.user.id, action: "task.created", entityType: "task", entityId: created.id, after: { projectId, title: created.title } });
  revalidatePath("/projects/" + projectId);
}

export async function setTaskStatus(projectId: string, taskId: string, formData: FormData) {
  const current = await requireOnboarded();
  if (!(await memberOf(projectId, current.user.id))) throw new Error("Not a project member");
  const status = z.enum(["todo", "in_progress", "blocked", "done"]).safeParse(formData.get("status"));
  if (!status.success) throw new Error("Invalid status");
  const rows = await db.select().from(task).where(and(eq(task.id, taskId), eq(task.projectId, projectId))).limit(1);
  if (!rows[0]) throw new Error("Task not found");
  await db.transaction(async (tx) => {
    await tx.update(task).set({ status: status.data, completedAt: status.data === "done" ? new Date() : null }).where(eq(task.id, taskId));
    await tx.insert(taskEvent).values({ taskId, actorId: current.user.id, kind: "status_changed", payloadJson: { from: rows[0].status, to: status.data } });
  });
  await appendAuditEvent({ actorId: current.user.id, action: "task.status_changed", entityType: "task", entityId: taskId, before: { status: rows[0].status }, after: { status: status.data } });
  revalidatePath("/projects/" + projectId);
}

export async function addComment(projectId: string, taskId: string, formData: FormData) {
  const current = await requireOnboarded();
  await enforceRateLimit("comment:create:" + current.user.id, 60, 60 * 60 * 1000);
  if (!(await memberOf(projectId, current.user.id))) throw new Error("Not a project member");
  const body = z.string().trim().min(2).max(1500).safeParse(formData.get("body"));
  if (!body.success) throw new Error("Write a comment first.");
  const taskRows = await db.select({ id: task.id }).from(task).where(and(eq(task.id, taskId), eq(task.projectId, projectId))).limit(1);
  if (!taskRows[0]) throw new Error("Task not found in this project.");
  const [comment] = await db.insert(taskComment).values({ taskId, authorId: current.user.id, body: body.data }).returning();
  await appendAuditEvent({ actorId: current.user.id, action: "comment.created", entityType: "task_comment", entityId: comment.id, after: { projectId, taskId } });
  revalidatePath("/projects/" + projectId);
}

const cadenceSchema = z.object({
  kind: z.enum(["daily", "weekly", "monthly"]),
  summary: z.string().trim().min(20).max(1200),
  blockers: z.string().trim().max(600).optional(),
  nextStep: z.string().trim().max(600).optional(),
});

export async function addCadence(projectId: string, formData: FormData) {
  const current = await requireOnboarded();
  await enforceRateLimit("cadence:create:" + current.user.id, 10, 24 * 60 * 60 * 1000);
  if (!(await memberOf(projectId, current.user.id))) throw new Error("Not a project member");
  const parsed = cadenceSchema.safeParse({ kind: formData.get("kind"), summary: formData.get("summary"), blockers: formData.get("blockers"), nextStep: formData.get("nextStep") });
  if (!parsed.success) throw new Error("A check-in needs at least 20 characters.");
  const periodStart = new Date().toISOString().slice(0, 10);
  const [entry] = await db.insert(cadenceEntry).values({ projectId, authorId: current.user.id, kind: parsed.data.kind, periodStart, summary: parsed.data.summary, blockers: parsed.data.blockers || null, nextStep: parsed.data.nextStep || null, visibility: "team" }).returning();
  await appendAuditEvent({ actorId: current.user.id, action: "cadence.created", entityType: "cadence_entry", entityId: entry.id, after: { projectId, kind: entry.kind } });
  revalidatePath("/projects/" + projectId);
}

export async function createMilestone(projectId: string, formData: FormData) {
  const current = await requireOnboarded();
  if (!(await memberOf(projectId, current.user.id))) throw new Error("Not a project member");
  const parsed = z.object({ title: z.string().trim().min(4).max(160), description: z.string().trim().max(600).optional(), dueAt: z.string().optional() }).safeParse({ title: formData.get("title"), description: formData.get("description"), dueAt: formData.get("dueAt") });
  if (!parsed.success) throw new Error("Check the milestone fields.");
  const [created] = await db.insert(milestone).values({ projectId, title: parsed.data.title, description: parsed.data.description || null, dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null }).returning();
  await appendAuditEvent({ actorId: current.user.id, action: "milestone.created", entityType: "milestone", entityId: created.id, after: { projectId, title: created.title } });
  revalidatePath("/projects/" + projectId);
}