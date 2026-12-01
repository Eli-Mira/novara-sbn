import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { build, projectMember, scoreAppeal, scoreEvent, supportCase } from "@/db/schema";
import type { CurrentUser } from "@/lib/session";
import { decideEvidenceAccess, type EvidenceAccess } from "@/lib/evidence-policy";

export type { EvidenceAccess };

const OPEN_CASE_STATUSES = ["open", "waiting_on_student", "waiting_on_team"] as const;
const OPEN_APPEAL_STATUSES = ["open", "under_review"] as const;

/**
 * Private evidence is visible to the builder, their project team, or a reviewer
 * with a current, build-linked support case or appeal. Capability alone is not
 * enough: it must be scoped to a live review of this specific build.
 */
export async function resolveEvidenceAccess(current: CurrentUser, buildId: string): Promise<EvidenceAccess | null> {
  const rows = await db.select({ submittedBy: build.submittedBy, projectId: build.projectId }).from(build).where(eq(build.id, buildId)).limit(1);
  const row = rows[0];
  if (!row) return null;
  if (row.submittedBy === current.user.id) return { mode: "member" };
  const member = await db.select({ id: projectMember.id }).from(projectMember).where(and(eq(projectMember.projectId, row.projectId), eq(projectMember.userId, current.user.id))).limit(1);
  if (member[0]) return { mode: "member" };
  let openCaseId: string | null = null;
  let openAppealId: string | null = null;
  if (current.capabilities.includes("support.access")) {
    const cases = await db
      .select({ id: supportCase.id })
      .from(supportCase)
      .innerJoin(scoreEvent, eq(supportCase.scoreEventId, scoreEvent.id))
      .where(and(eq(scoreEvent.buildId, buildId), eq(supportCase.subjectUserId, row.submittedBy), inArray(supportCase.status, [...OPEN_CASE_STATUSES])))
      .limit(1);
    openCaseId = cases[0]?.id ?? null;
  }
  if (current.capabilities.includes("score.correct")) {
    const appeals = await db
      .select({ id: scoreAppeal.id })
      .from(scoreAppeal)
      .innerJoin(scoreEvent, eq(scoreAppeal.scoreEventId, scoreEvent.id))
      .where(and(eq(scoreEvent.buildId, buildId), eq(scoreAppeal.userId, row.submittedBy), inArray(scoreAppeal.status, [...OPEN_APPEAL_STATUSES])))
      .limit(1);
    openAppealId = appeals[0]?.id ?? null;
  }
  return decideEvidenceAccess({ isOwner: false, isProjectMember: false, capabilities: current.capabilities, openCaseId, openAppealId });
}