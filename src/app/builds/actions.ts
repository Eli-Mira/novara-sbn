"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attestation, build, buildArtifact, buildContribution, evidenceItem, notification, project, projectMember, scoreAdjustment, scoreAppeal, scoreEvent } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { getActiveRubric, getLatestScore } from "@/lib/scoring-service";
import { resolveEvidenceAccess } from "@/lib/evidence-access";
import { appendAuditEvent } from "@/lib/audit";
import { scoreAndPersist } from "@/lib/scoring-service";
import { processUpload, putObject, safeFilename } from "@/lib/storage";
import { enforceRateLimit } from "@/lib/rate-limit";

export type BuildFormState = { error?: string };

const optionalUrl = z.string().trim().url().max(500).optional().or(z.literal(""));

const buildSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(8).max(140),
  summary: z.string().trim().min(30).max(600),
  category: z.enum(["education", "health", "civic", "climate", "creative", "other"]),
  skills: z.string().trim().min(2).max(300),
  repoUrl: optionalUrl,
  demoUrl: optionalUrl,
  docsUrl: optionalUrl,
  problemStatement: z.string().trim().min(80).max(2000),
  targetUser: z.string().trim().min(20).max(500),
  userConversations: z.coerce.number().int().min(0).max(500),
  successMetric: z.string().trim().min(20).max(500),
  originalityNote: z.string().trim().min(40).max(1200),
  priorArt: z.string().trim().min(20).max(1200),
  coreFeaturesPlanned: z.coerce.number().int().min(1).max(100),
  coreFeaturesComplete: z.coerce.number().int().min(0).max(100),
  knownLimitations: z.string().trim().min(20).max(1200),
  accessibilityNotes: z.string().trim().max(1200).optional(),
  securityNotes: z.string().trim().max(1200).optional(),
  contributionRole: z.string().trim().min(2).max(80),
  contributionStatement: z.string().trim().min(40).max(1500),
  agree: z.literal("on"),
  responsible: z.literal("on"),
});

export async function createBuild(_previous: BuildFormState, formData: FormData): Promise<BuildFormState> {
  const current = await requireOnboarded();
  await enforceRateLimit("build:create:" + current.user.id, 5, 60 * 60 * 1000);
  const parsed = buildSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the build details." };
  const data = parsed.data;
  const member = await db.select({ id: projectMember.id }).from(projectMember).where(and(eq(projectMember.projectId, data.projectId), eq(projectMember.userId, current.user.id))).limit(1);
  if (member.length === 0) return { error: "You need to be a project member to submit a build." };
  if (data.coreFeaturesComplete > data.coreFeaturesPlanned) return { error: "Completed features cannot exceed planned features." };
  const projectRows = await db.select().from(project).where(eq(project.id, data.projectId)).limit(1);
  if (!projectRows[0]) return { error: "That project no longer exists." };

  const skills = data.skills.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 12);
  const checks = {
    demoWorking: formData.get("demoWorking") === "on",
    errorStatesCovered: formData.get("errorStatesCovered") === "on",
    docsComplete: formData.get("docsComplete") === "on",
    testsPassing: formData.get("testsPassing") === "on",
    lintPassing: formData.get("lintPassing") === "on",
    accessibilityChecked: formData.get("accessibilityChecked") === "on",
    openSource: formData.get("openSource") === "on",
    externalReuse: formData.get("externalReuse") === "on",
    externalAdoption: formData.get("externalAdoption") === "on",
    reproducible: formData.get("reproducible") === "on",
  };

  const [created] = await db.transaction(async (tx) => {
    const inserted = await tx.insert(build).values({
      projectId: data.projectId, submittedBy: current.user.id, title: data.title, summary: data.summary, category: data.category,
      skills, status: "submitted", repoUrl: data.repoUrl || null, demoUrl: data.demoUrl || null, docsUrl: data.docsUrl || null,
      problemStatement: data.problemStatement, targetUser: data.targetUser, userConversations: data.userConversations,
      successMetric: data.successMetric, originalityNote: data.originalityNote, priorArt: data.priorArt,
      coreFeaturesPlanned: data.coreFeaturesPlanned, coreFeaturesComplete: data.coreFeaturesComplete,
      knownLimitations: data.knownLimitations, accessibilityNotes: data.accessibilityNotes || null, securityNotes: data.securityNotes || null,
      ...checks, contributorAttested: true, responsibleChecked: true, submittedAt: new Date(),
    }).returning();
    await tx.insert(buildContribution).values({ buildId: inserted[0].id, userId: current.user.id, role: data.contributionRole, statement: data.contributionStatement });
    return inserted;
  });

  await appendAuditEvent({ actorId: current.user.id, action: "build.submitted", entityType: "build", entityId: created.id, after: { projectId: data.projectId, title: created.title } });
  try {
    await scoreAndPersist(created.id, current.user.id);
  } catch (error) {
    console.error("Initial scoring failed", error);
  }
  redirect("/builds/" + created.id + "?submitted=1");
}

async function assertScoreMutable(buildId: string) {
  const correction = await db.select({ id: scoreEvent.id }).from(scoreEvent).where(and(eq(scoreEvent.buildId, buildId), eq(scoreEvent.eventType, "correction"))).limit(1);
  if (correction[0]) throw new Error("This score has a human correction. Ask a reviewer to adjust the corrected record instead of re-scoring.");
  const pending = await db.select({ id: scoreAdjustment.id }).from(scoreAdjustment).innerJoin(scoreEvent, eq(scoreAdjustment.scoreEventId, scoreEvent.id)).where(and(eq(scoreEvent.buildId, buildId), eq(scoreAdjustment.status, "pending"))).limit(1);
  if (pending[0]) throw new Error("A correction is waiting for approval. Wait for that decision before changing the score.");
}

async function ownerOf(buildId: string, userId: string) {
  const rows = await db.select({ build, member: projectMember.id }).from(build).innerJoin(project, eq(build.projectId, project.id)).leftJoin(projectMember, and(eq(projectMember.projectId, project.id), eq(projectMember.userId, userId))).where(eq(build.id, buildId)).limit(1);
  const row = rows[0];
  if (!row) throw new Error("Build not found");
  return { build: row.build, isOwner: row.build.submittedBy === userId };
}

export async function addEvidence(buildId: string, formData: FormData) {
  const current = await requireOnboarded();
  const { isOwner } = await ownerOf(buildId, current.user.id);
  if (!isOwner) throw new Error("Only the submitter can add evidence");
  const parsed = z.object({
    kind: z.enum(["interview", "observation", "test-report", "accessibility-report", "security-review", "decision", "documentation", "usage", "other"]),
    source: z.enum(["peer", "artifact", "github", "external"]),
    label: z.string().trim().min(5).max(240),
    url: optionalUrl,
  }).safeParse({ kind: formData.get("kind"), source: formData.get("source"), label: formData.get("label"), url: formData.get("url") });
  if (!parsed.success) throw new Error("Check the evidence fields.");
  const [item] = await db.insert(evidenceItem).values({ buildId, kind: parsed.data.kind, source: parsed.data.source, label: parsed.data.label, url: parsed.data.url || null }).returning();
  await appendAuditEvent({ actorId: current.user.id, action: "evidence.added", entityType: "evidence_item", entityId: item.id, after: { buildId, kind: item.kind } });
  revalidatePath("/builds/" + buildId);
}

export async function addContribution(buildId: string, formData: FormData) {
  const current = await requireOnboarded();
  await enforceRateLimit("collaborator:add:" + current.user.id, 20, 60 * 60 * 1000);
  const { isOwner, build: item } = await ownerOf(buildId, current.user.id);
  if (!isOwner) throw new Error("Only the submitter can add collaborators");
  const parsed = z.object({ email: z.string().trim().email(), role: z.string().trim().min(2).max(80), statement: z.string().trim().min(40).max(1500) }).safeParse({ email: formData.get("email"), role: formData.get("role"), statement: formData.get("statement") });
  if (!parsed.success) throw new Error("Check the collaborator fields.");
  const { user } = await import("@/db/schema");
  const target = await db.select().from(user).where(eq(user.email, parsed.data.email.toLowerCase())).limit(1);
  if (!target[0]) throw new Error("That collaborator needs an account first.");
  const projectMemberRow = await db.select({ id: projectMember.id }).from(projectMember).where(and(eq(projectMember.projectId, item.projectId), eq(projectMember.userId, target[0].id))).limit(1);
  if (projectMemberRow.length === 0) throw new Error("Collaborators must be members of the project.");
  await db.insert(buildContribution).values({ buildId, userId: target[0].id, role: parsed.data.role, statement: parsed.data.statement }).onConflictDoNothing();
  if (target[0].id !== current.user.id) {
    await db.insert(notification).values({ userId: target[0].id, kind: "collaboration", title: "You were added to a build", body: "Review the contribution statement. It is not shown on a public portfolio unless you allow it.", href: "/builds/" + buildId });
  }
  await appendAuditEvent({ actorId: current.user.id, action: "build.collaborator_added", entityType: "build", entityId: buildId, after: { collaboratorId: target[0].id, role: parsed.data.role } });
  revalidatePath("/builds/" + buildId);
}

export async function uploadArtifact(buildId: string, formData: FormData) {
  const current = await requireOnboarded();
  await enforceRateLimit("artifact:upload:" + current.user.id, 30, 60 * 60 * 1000);
  const { isOwner } = await ownerOf(buildId, current.user.id);
  if (!isOwner) throw new Error("Only the submitter can upload artifacts");
  const file = formData.get("file");
  if (!(file instanceof File)) throw new Error("Choose a file.");
  const processed = await processUpload(file);
  const key = "builds/" + buildId + "/" + randomUUID() + "." + processed.extension;
  await putObject(key, processed.buffer, processed.contentType);
  const { createHash } = await import("node:crypto");
  const [artifact] = await db.insert(buildArtifact).values({ buildId, uploadedBy: current.user.id, filename: safeFilename(file.name), contentType: processed.contentType, byteSize: processed.buffer.length, sha256: createHash("sha256").update(processed.buffer).digest("hex"), storageKey: key }).returning();
  await appendAuditEvent({ actorId: current.user.id, action: "artifact.uploaded", entityType: "build_artifact", entityId: artifact.id, after: { buildId, contentType: artifact.contentType, byteSize: artifact.byteSize } });
  revalidatePath("/builds/" + buildId);
}

export async function rescoreBuild(buildId: string) {
  const current = await requireOnboarded();
  const { isOwner } = await ownerOf(buildId, current.user.id);
  if (!isOwner) throw new Error("Only the submitter can request a rescore");
  await assertScoreMutable(buildId);
  await scoreAndPersist(buildId, current.user.id);
  revalidatePath("/builds/" + buildId);
}

export async function requestAppeal(buildId: string, formData: FormData) {
  const current = await requireOnboarded();
  await enforceRateLimit("appeal:open:" + current.user.id, 3, 24 * 60 * 60 * 1000);
  const { isOwner } = await ownerOf(buildId, current.user.id);
  if (!isOwner) throw new Error("Only the submitter can appeal");
  const statement = z.string().trim().min(40).max(2000).safeParse(formData.get("statement"));
  if (!statement.success) throw new Error("Explain what should be reviewed in at least 40 characters.");
  const latest = await getLatestScore(buildId);
  if (!latest) throw new Error("No score to appeal yet.");
  await db.insert(scoreAppeal).values({ scoreEventId: latest.event.id, userId: current.user.id, statement: statement.data });
  await appendAuditEvent({ actorId: current.user.id, action: "score.appeal_opened", entityType: "score_event", entityId: latest.event.id, after: { buildId } });
  revalidatePath("/builds/" + buildId);
}

export async function addAttestation(buildId: string, formData: FormData) {
  const current = await requireOnboarded();
  if (!current.capabilities.includes("score.correct")) throw new Error("Not allowed");
  const access = await resolveEvidenceAccess(current, buildId);
  if (!access || access.mode === "member") throw new Error("Attestations require a build-linked support case or open review.");
  const parsed = z.object({ code: z.string().min(2).max(60), level: z.coerce.number().int().min(0).max(4), rationale: z.string().trim().min(40).max(1200) }).safeParse({ code: formData.get("code"), level: formData.get("level"), rationale: formData.get("rationale") });
  if (!parsed.success) throw new Error("Check the attestation fields.");
  const buildRow = await db.select({ submittedBy: build.submittedBy }).from(build).where(eq(build.id, buildId)).limit(1);
  if (!buildRow[0]) throw new Error("Build not found");
  if (buildRow[0].submittedBy === current.user.id) throw new Error("You cannot attest your own build. A different reviewer must record human judgment.");
  await assertScoreMutable(buildId);
  const active = await getActiveRubric();
  if (!active.criteria.some((criterion) => criterion.code === parsed.data.code)) throw new Error("That criterion is not in the active rubric.");
  await db.insert(attestation).values({ buildId, criterionCode: parsed.data.code, reviewerId: current.user.id, level: parsed.data.level, rationale: parsed.data.rationale }).onConflictDoUpdate({ target: [attestation.buildId, attestation.criterionCode], set: { level: parsed.data.level, rationale: parsed.data.rationale, reviewerId: current.user.id } });
  await scoreAndPersist(buildId, current.user.id);
  await appendAuditEvent({ actorId: current.user.id, action: "attestation.recorded", entityType: "build", entityId: buildId, after: { criterion: parsed.data.code, level: parsed.data.level } });
  revalidatePath("/builds/" + buildId);
}