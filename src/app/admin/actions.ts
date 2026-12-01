"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminCapability, build, dataRequest, notification, retentionAction, rubricCriterion, rubricVersion, scoreAdjustment, scoreAppeal, scoreEvent, supportCase } from "@/db/schema";
import { requireCapability } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";
import { rubricChecksum, validateRubric, type Criterion, type CriterionCode } from "@/lib/rubric";
import { getLatestScore } from "@/lib/scoring-service";
import { enforceRateLimit } from "@/lib/rate-limit";
import { canGrantCapability, type CapabilityName } from "@/lib/capability-policy";
import { decideAdjustment, planCorrection } from "@/lib/correction-policy";

const capabilitySchema = z.enum(["rubric.publish", "user.manage", "score.correct", "score.correct.approve", "moderation.manage", "support.access", "retention.manage"]);

export async function grantCapability(targetId: string, formData: FormData) {
  const current = await requireCapability("user.manage");
  const capability = capabilitySchema.safeParse(formData.get("capability"));
  if (!capability.success) throw new Error("Unknown capability");
  const decision = canGrantCapability({ actorId: current.user.id, targetId, actorRole: current.user.role ?? "student", capability: capability.data as CapabilityName });
  if (!decision.allowed && decision.reason === "self") throw new Error("You cannot grant a capability to yourself. Ask another steward.");
  if (!decision.allowed) throw new Error("Only a steward with the admin role can grant user management.");
  await db.insert(adminCapability).values({ userId: targetId, capability: capability.data, grantedBy: current.user.id }).onConflictDoNothing();
  await appendAuditEvent({ actorId: current.user.id, action: "capability.granted", entityType: "user", entityId: targetId, after: { capability: capability.data } });
  revalidatePath("/admin/users");
}

export async function revokeCapability(targetId: string, capability: string) {
  const current = await requireCapability("user.manage");
  if (targetId === current.user.id && capability === "user.manage") throw new Error("You cannot remove your own user-management capability. Ask another steward.");
  await db.delete(adminCapability).where(and(eq(adminCapability.userId, targetId), eq(adminCapability.capability, capability)));
  await appendAuditEvent({ actorId: current.user.id, action: "capability.revoked", entityType: "user", entityId: targetId, before: { capability } });
  revalidatePath("/admin/users");
}

export async function publishRubric(formData: FormData) {
  const current = await requireCapability("rubric.publish");
  const version = z.string().trim().regex(/^\d+\.\d+\.\d+$/, "Use semantic versioning").safeParse(formData.get("version"));
  const note = z.string().trim().min(20).max(1000).safeParse(formData.get("note"));
  if (!version.success || !note.success) redirect("/admin/rubric?error=fields");
  const activeRows = await db.select().from(rubricVersion).where(eq(rubricVersion.status, "active")).limit(1);
  const active = activeRows[0];
  if (!active) throw new Error("No active rubric");
  const existingCriteria = await db.select().from(rubricCriterion).where(eq(rubricCriterion.rubricVersionId, active.id)).orderBy(rubricCriterion.sortOrder);
  const criteria: Criterion[] = existingCriteria.map((item) => {
    const pure = ["meaningful_originality", "verified_difficulty"].includes(item.code);
    const points = Number(formData.get("points_" + item.code) ?? item.maxPoints);
    return { code: item.code as CriterionCode, title: item.title, maxPoints: points, description: item.description, evidenceRequired: item.evidenceRequired, attestationRequired: pure ? true : formData.get("att_" + item.code) === "on", pureAttestation: pure };
  });
  const errors = validateRubric(criteria);
  if (errors.length > 0 || criteria.some((item) => !Number.isInteger(item.maxPoints) || item.maxPoints < 0)) redirect("/admin/rubric?error=weights");
  let created;
  try {
    created = await db.transaction(async (tx) => {
      await tx.update(rubricVersion).set({ status: "archived" }).where(eq(rubricVersion.id, active.id));
      const [inserted] = await tx.insert(rubricVersion).values({ version: version.data, status: "active", baseMax: 100, bonusMax: 10, checksum: rubricChecksum(criteria), createdBy: current.user.id, publishedBy: current.user.id, publishedAt: new Date() }).returning();
      await tx.insert(rubricCriterion).values(criteria.map((item, index) => ({ rubricVersionId: inserted.id, code: item.code, title: item.title, description: item.description, maxPoints: item.maxPoints, sortOrder: index, attestationRequired: item.attestationRequired, evidenceRequired: item.evidenceRequired })));
      return inserted;
    });
  } catch {
    redirect("/admin/rubric?error=version");
  }
  await appendAuditEvent({ actorId: current.user.id, action: "rubric.published", entityType: "rubric_version", entityId: created.id, reason: note.data, before: { version: active.version }, after: { version: created.version, checksum: created.checksum, weights: criteria.map((item) => [item.code, item.maxPoints]) } });
  revalidatePath("/admin/rubric");
  revalidatePath("/transparency");
  redirect("/admin/rubric?published=1");
}

const correctionSchema = z.object({
  delta: z.coerce.number().int().min(-100).max(100),
  reason: z.string().trim().min(40).max(2000),
  appealId: z.string().optional(),
});

async function validateAppeal(appealId: string, eventId: string, buildOwnerId: string) {
  const rows = await db.select().from(scoreAppeal).where(eq(scoreAppeal.id, appealId)).limit(1);
  const appeal = rows[0];
  if (!appeal || appeal.scoreEventId !== eventId || appeal.userId !== buildOwnerId) throw new Error("That review request does not belong to this score event.");
  if (!["open", "under_review"].includes(appeal.status)) throw new Error("That review request is already closed.");
  return appeal;
}

export async function correctScore(scoreEventId: string, formData: FormData) {
  const current = await requireCapability("score.correct");
  await enforceRateLimit("score:correct:" + current.user.id, 30, 24 * 60 * 60 * 1000);
  const parsed = correctionSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success || parsed.data.delta === 0) throw new Error("A correction needs a non-zero delta and a 40+ character reason.");
  const rows = await db.select({ event: scoreEvent, build }).from(scoreEvent).innerJoin(build, eq(scoreEvent.buildId, build.id)).where(eq(scoreEvent.id, scoreEventId)).limit(1);
  const row = rows[0];
  if (!row) throw new Error("Score event not found");
  const latest = await getLatestScore(row.build.id);
  const pending = await db.select({ id: scoreAdjustment.id }).from(scoreAdjustment).where(and(eq(scoreAdjustment.scoreEventId, row.event.id), eq(scoreAdjustment.status, "pending"))).limit(1);
  const plan = planCorrection({ actorId: current.user.id, ownerId: row.build.submittedBy, requestedEventId: row.event.id, latestEventId: latest?.event.id ?? null, hasPending: pending.length > 0, delta: parsed.data.delta });
  if (plan === "self-denied") throw new Error("You cannot correct your own build. A different reviewer must handle it.");
  if (plan === "stale") throw new Error("This score changed while you were reviewing it. Reload and use the latest event.");
  if (plan === "already-pending") throw new Error("A correction for this score is already waiting for a second approver.");
  if (parsed.data.appealId) await validateAppeal(parsed.data.appealId, row.event.id, row.build.submittedBy);
  const requestedDelta = parsed.data.delta;
  const applyNow = plan === "apply-now";
  if (!applyNow) {
    await db.transaction(async (tx) => {
      await tx.insert(scoreAdjustment).values({ scoreEventId: row.event.id, requestedBy: current.user.id, appealId: parsed.data.appealId ?? null, deltaPoints: requestedDelta, reason: parsed.data.reason, status: "pending" });
      const approvers = await tx.select({ userId: adminCapability.userId }).from(adminCapability).where(eq(adminCapability.capability, "score.correct.approve"));
      const recipients = approvers.map((item) => item.userId).filter((userId) => userId !== current.user.id);
      if (recipients.length > 0) await tx.insert(notification).values(recipients.map((userId) => ({ userId, kind: "score_correction_pending", title: "A correction needs a second approver", body: "A reviewer requested a change larger than 10 points. Review the evidence before approving.", href: "/admin/corrections" })));
    });
    await appendAuditEvent({ actorId: current.user.id, action: "score.correction_requested", entityType: "score_event", entityId: row.event.id, reason: parsed.data.reason, after: { delta: requestedDelta, appealId: parsed.data.appealId ?? null } });
    revalidatePath("/admin/corrections");
    redirect("/admin/corrections?pending=1");
  }
  const total = Math.max(0, Math.min(110, row.event.totalPoints + requestedDelta));
  const delta = total - row.event.totalPoints;
  if (delta === 0) throw new Error("The correction would not change the score.");
  const created = await db.transaction(async (tx) => {
    const [inserted] = await tx.insert(scoreEvent).values({ scoringRunId: row.event.scoringRunId, buildId: row.event.buildId, eventType: "correction", status: "corrected", basePoints: Math.max(0, Math.min(100, row.event.basePoints + delta)), bonusPoints: row.event.bonusPoints, totalPoints: total, confidence: row.event.confidence, flagsJson: row.event.flagsJson, visibility: row.event.visibility, supersedesEventId: row.event.id, actorId: current.user.id, reason: parsed.data.reason, publishedAt: new Date() }).returning();
    await tx.insert(scoreAdjustment).values({ scoreEventId: row.event.id, requestedBy: current.user.id, approvedBy: current.user.id, appealId: parsed.data.appealId ?? null, deltaPoints: delta, reason: parsed.data.reason, status: "approved", decidedAt: new Date() });
    if (parsed.data.appealId) await tx.update(scoreAppeal).set({ status: "resolved", resolution: parsed.data.reason, decidedAt: new Date() }).where(eq(scoreAppeal.id, parsed.data.appealId));
    await tx.insert(notification).values({ userId: row.build.submittedBy, kind: "score_corrected", title: "A reviewer corrected your score", body: "The change and reason are visible on your build. You can reply or ask for another review.", href: "/builds/" + row.build.id });
    return inserted;
  });
  await appendAuditEvent({ actorId: current.user.id, action: "score.corrected", entityType: "score_event", entityId: created.id, reason: parsed.data.reason, before: { scoreEventId: row.event.id, total: row.event.totalPoints }, after: { scoreEventId: created.id, total, delta } });
  revalidatePath("/admin/corrections");
  revalidatePath("/builds/" + row.build.id);
  redirect("/admin/corrections?corrected=1");
}

export async function approveScoreCorrection(adjustmentId: string) {
  const current = await requireCapability("score.correct.approve");
  await enforceRateLimit("score:approve:" + current.user.id, 30, 24 * 60 * 60 * 1000);
  const rows = await db.select({ adjustment: scoreAdjustment, event: scoreEvent, build }).from(scoreAdjustment).innerJoin(scoreEvent, eq(scoreAdjustment.scoreEventId, scoreEvent.id)).innerJoin(build, eq(scoreEvent.buildId, build.id)).where(eq(scoreAdjustment.id, adjustmentId)).limit(1);
  const row = rows[0];
  if (!row) throw new Error("Correction request not found");
  const denial = decideAdjustment({ actorId: current.user.id, requesterId: row.adjustment.requestedBy, ownerId: row.build.submittedBy, status: row.adjustment.status });
  if (denial === "decided") throw new Error("That correction is already decided.");
  if (denial === "same-reviewer") throw new Error("A second, different approver must decide this correction.");
  if (denial === "own-build") throw new Error("You cannot approve a correction to your own build.");
  const latest = await getLatestScore(row.build.id);
  if (!latest || latest.event.id !== row.event.id) throw new Error("The score changed after this request. Reject it and ask for a new review.");
  const total = Math.max(0, Math.min(110, row.event.totalPoints + row.adjustment.deltaPoints));
  const delta = total - row.event.totalPoints;
  if (delta === 0) throw new Error("The correction would not change the score.");
  const created = await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(scoreAdjustment).where(eq(scoreAdjustment.id, adjustmentId)).for("update");
    if (!locked || locked.status !== "pending") throw new Error("That correction was already decided.");
    const [inserted] = await tx.insert(scoreEvent).values({ scoringRunId: row.event.scoringRunId, buildId: row.build.id, eventType: "correction", status: "corrected", basePoints: Math.max(0, Math.min(100, row.event.basePoints + delta)), bonusPoints: row.event.bonusPoints, totalPoints: total, confidence: row.event.confidence, flagsJson: row.event.flagsJson, visibility: row.event.visibility, supersedesEventId: row.event.id, actorId: current.user.id, reason: locked.reason, publishedAt: new Date() }).returning();
    await tx.update(scoreAdjustment).set({ status: "approved", approvedBy: current.user.id, deltaPoints: delta, decidedAt: new Date() }).where(and(eq(scoreAdjustment.id, adjustmentId), eq(scoreAdjustment.status, "pending")));
    if (locked.appealId) await tx.update(scoreAppeal).set({ status: "resolved", resolution: locked.reason, decidedAt: new Date() }).where(eq(scoreAppeal.id, locked.appealId));
    await tx.insert(notification).values({ userId: row.build.submittedBy, kind: "score_corrected", title: "A reviewer corrected your score", body: "A second reviewer approved the change. The reason is visible on your build.", href: "/builds/" + row.build.id });
    return inserted;
  });
  await appendAuditEvent({ actorId: current.user.id, action: "score.correction_approved", entityType: "score_event", entityId: created.id, reason: row.adjustment.reason, before: { scoreEventId: row.event.id, total: row.event.totalPoints }, after: { scoreEventId: created.id, total, delta, requestedBy: row.adjustment.requestedBy } });
  revalidatePath("/admin/corrections");
  revalidatePath("/builds/" + row.build.id);
  redirect("/admin/corrections?approved=1");
}

export async function rejectScoreCorrection(adjustmentId: string, formData: FormData) {
  const current = await requireCapability("score.correct.approve");
  const note = z.string().trim().min(20).max(1000).safeParse(formData.get("note"));
  if (!note.success) throw new Error("Write at least 20 characters explaining the rejection.");
  const rows = await db.select({ adjustment: scoreAdjustment, event: scoreEvent, build }).from(scoreAdjustment).innerJoin(scoreEvent, eq(scoreAdjustment.scoreEventId, scoreEvent.id)).innerJoin(build, eq(scoreEvent.buildId, build.id)).where(eq(scoreAdjustment.id, adjustmentId)).limit(1);
  const row = rows[0];
  if (!row) throw new Error("That correction is already decided.");
  const denial = decideAdjustment({ actorId: current.user.id, requesterId: row.adjustment.requestedBy, ownerId: row.build.submittedBy, status: row.adjustment.status });
  if (denial === "decided") throw new Error("That correction is already decided.");
  if (denial === "same-reviewer") throw new Error("A second, different approver must decide this correction.");
  if (denial === "own-build") throw new Error("You cannot decide a correction to your own build.");
  await db.update(scoreAdjustment).set({ status: "rejected", approvedBy: current.user.id, decidedAt: new Date() }).where(and(eq(scoreAdjustment.id, adjustmentId), eq(scoreAdjustment.status, "pending")));
  await db.insert(notification).values({ userId: row.adjustment.requestedBy, kind: "score_correction_rejected", title: "A correction request was returned", body: note.data, href: "/admin/corrections" });
  await appendAuditEvent({ actorId: current.user.id, action: "score.correction_rejected", entityType: "score_event", entityId: row.event.id, reason: note.data, after: { adjustmentId } });
  revalidatePath("/admin/corrections");
  redirect("/admin/corrections?rejected=1");
}

export async function recordPrivateEvidenceView(caseId: string, buildId: string) {
  await requireCapability("support.access");
  const [buildRows, caseRows] = await Promise.all([
    db.select({ submittedBy: build.submittedBy }).from(build).where(eq(build.id, buildId)).limit(1),
    db.select().from(supportCase).where(eq(supportCase.id, caseId)).limit(1),
  ]);
  if (!buildRows[0] || !caseRows[0]) throw new Error("Case or build not found");
  const item = caseRows[0];
  if (item.subjectUserId !== buildRows[0].submittedBy) throw new Error("That build does not belong to the person in this case.");
  if (!["open", "waiting_on_student", "waiting_on_team"].includes(item.status)) throw new Error("Private evidence requires an open support, appeal, or moderation case.");
  if (!item.scoreEventId) throw new Error("This case is not linked to a scored build.");
  const linked = await db.select({ buildId: scoreEvent.buildId }).from(scoreEvent).where(eq(scoreEvent.id, item.scoreEventId)).limit(1);
  if (linked[0]?.buildId !== buildId) throw new Error("That build is not the evidence linked to this case.");
  redirect("/builds/" + buildId);
}

export async function updateDataRequest(requestId: string, formData: FormData) {
  const current = await requireCapability("retention.manage");
  const status = z.enum(["running", "completed", "ready_for_operator"]).safeParse(formData.get("status"));
  const note = z.string().trim().min(10).max(500).safeParse(formData.get("note"));
  if (!status.success || !note.success) throw new Error("Choose a status and write at least 10 characters of context.");
  const rows = await db.select().from(dataRequest).where(eq(dataRequest.id, requestId)).limit(1);
  const item = rows[0];
  if (!item) throw new Error("Request not found");
  if (item.status === "completed" || item.status === "cancelled") throw new Error("That request is already closed.");
  if (item.kind === "delete" && status.data === "completed") throw new Error("Deletion is completed only by the documented operator runbook, never by a status button.");
  if (status.data === "completed" && item.kind !== "export") throw new Error("Only an export can be marked delivered here.");
  await db.update(dataRequest).set({ status: status.data, completedAt: status.data === "completed" ? new Date() : null }).where(eq(dataRequest.id, requestId));
  await db.insert(notification).values({ userId: item.userId, kind: "privacy", title: item.kind === "export" ? "Your data export is ready" : "Your deletion request moved forward", body: item.kind === "export" ? "Download your machine-readable copy from Settings. The request is now closed." : "A steward reviewed your request. Nothing is deleted without the documented, human-run procedure.", href: "/settings" });
  await appendAuditEvent({ actorId: current.user.id, action: "data_request.updated", entityType: "data_request", entityId: requestId, reason: note.data, before: { status: item.status }, after: { status: status.data } });
  revalidatePath("/admin/retention");
}

export async function scheduleRetentionReview(formData: FormData) {
  const current = await requireCapability("retention.manage");
  const userId = z.string().min(1).safeParse(formData.get("userId"));
  const note = z.string().trim().min(10).max(500).safeParse(formData.get("note"));
  if (!userId.success || !note.success) throw new Error("Choose a person and write context.");
  const scheduledFor = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await db.insert(retentionAction).values({ userId: userId.data, kind: "inactivity_warning", scheduledFor, notes: note.data });
  await db.insert(notification).values({ userId: userId.data, kind: "retention", title: "Your account is quiet", body: "We have not seen activity for a while. Download anything you want to keep, or reply to a steward. Nothing is deleted today.", href: "/settings" });
  await appendAuditEvent({ actorId: current.user.id, action: "retention.review_scheduled", entityType: "user", entityId: userId.data, reason: note.data, after: { scheduledFor: scheduledFor.toISOString() } });
  revalidatePath("/admin/retention");
}