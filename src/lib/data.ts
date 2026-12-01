import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { build, cadenceEntry, membership, notification, project, projectMember, studio, task } from "@/db/schema";
import type { CurrentUser } from "@/lib/session";
import { getLatestScore } from "@/lib/scoring-service";

export async function myProjects(userId: string) {
  return db
    .select({ project, role: projectMember.role, studio })
    .from(projectMember)
    .innerJoin(project, eq(projectMember.projectId, project.id))
    .innerJoin(studio, eq(project.studioId, studio.id))
    .where(eq(projectMember.userId, userId))
    .orderBy(desc(project.createdAt));
}

export async function nextTasks(userId: string, limit = 4) {
  return db
    .select({ task, project })
    .from(task)
    .innerJoin(project, eq(task.projectId, project.id))
    .where(and(eq(task.assigneeId, userId), ne(task.status, "done")))
    .orderBy(sql`${task.dueAt} asc nulls last`, desc(task.priority))
    .limit(limit);
}

export async function recentCadence(projectIds: string[], limit = 3) {
  if (projectIds.length === 0) return [];
  return db
    .select({ entry: cadenceEntry, project })
    .from(cadenceEntry)
    .innerJoin(project, eq(cadenceEntry.projectId, project.id))
    .where(inArray(cadenceEntry.projectId, projectIds))
    .orderBy(desc(cadenceEntry.createdAt))
    .limit(limit);
}

export async function myBuilds(userId: string, limit = 6) {
  const rows = await db.select({ build, project }).from(build).innerJoin(project, eq(build.projectId, project.id)).where(eq(build.submittedBy, userId)).orderBy(desc(build.createdAt)).limit(limit);
  const withScores = [];
  for (const row of rows) {
    withScores.push({ ...row, score: await getLatestScore(row.build.id) });
  }
  return withScores;
}

export async function dashboardData(current: CurrentUser) {
  const [projects, tasks, notifications, studios] = await Promise.all([
    myProjects(current.user.id),
    nextTasks(current.user.id),
    db.select().from(notification).where(eq(notification.userId, current.user.id)).orderBy(desc(notification.createdAt)).limit(5),
    db.select({ studio, role: membership.role }).from(membership).innerJoin(studio, eq(membership.studioId, studio.id)).where(eq(membership.userId, current.user.id)),
  ]);
  const [cadence, builds] = await Promise.all([
    recentCadence(projects.map((row) => row.project.id)),
    myBuilds(current.user.id, 3),
  ]);
  return { projects, tasks, notifications, studios, cadence, builds };
}
