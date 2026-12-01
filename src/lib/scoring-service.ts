import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  attestation,
  build,
  buildArtifact,
  buildContribution,
  evidenceItem,
  githubEvidence,
  rubricCriterion,
  rubricVersion,
  scoreEvent,
  scoreItem,
  scoringRun,
  user,
} from "@/db/schema";
import { RUBRIC_ENGINE_VERSION, validateRubric, type Criterion, type CriterionCode } from "@/lib/rubric";
import { scoreBuild, type ScoringAttestation, type ScoringBuild, type ScoringInput } from "@/lib/scoring";
import { appendAuditEventTx, requestContext } from "@/lib/audit";

export async function getActiveRubric() {
  const versions = await db
    .select()
    .from(rubricVersion)
    .where(eq(rubricVersion.status, "active"))
    .limit(1);
  const version = versions[0];
  if (!version) throw new Error("No active rubric version is configured");
  const criteria = await db
    .select()
    .from(rubricCriterion)
    .where(eq(rubricCriterion.rubricVersionId, version.id))
    .orderBy(rubricCriterion.sortOrder);
  const typed: Criterion[] = criteria.map((item) => ({
    code: item.code as CriterionCode,
    title: item.title,
    maxPoints: item.maxPoints,
    description: item.description,
    evidenceRequired: item.evidenceRequired,
    attestationRequired: item.attestationRequired,
    pureAttestation: ["meaningful_originality", "verified_difficulty"].includes(item.code),
  }));
  return { version, criteria: typed, records: criteria };
}

function toScoringBuild(row: typeof build.$inferSelect): ScoringBuild {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    category: row.category,
    repoUrl: row.repoUrl,
    demoUrl: row.demoUrl,
    docsUrl: row.docsUrl,
    problemStatement: row.problemStatement,
    targetUser: row.targetUser,
    userConversations: row.userConversations,
    successMetric: row.successMetric,
    originalityNote: row.originalityNote,
    priorArt: row.priorArt,
    coreFeaturesPlanned: row.coreFeaturesPlanned,
    coreFeaturesComplete: row.coreFeaturesComplete,
    knownLimitations: row.knownLimitations,
    demoWorking: row.demoWorking,
    errorStatesCovered: row.errorStatesCovered,
    docsComplete: row.docsComplete,
    testsPassing: row.testsPassing,
    lintPassing: row.lintPassing,
    accessibilityNotes: row.accessibilityNotes,
    accessibilityChecked: row.accessibilityChecked,
    securityNotes: row.securityNotes,
    responsibleChecked: row.responsibleChecked,
    openSource: row.openSource,
    license: row.license,
    externalReuse: row.externalReuse,
    externalAdoption: row.externalAdoption,
    reproducible: row.reproducible,
    contributorAttested: row.contributorAttested,
    githubEvidenceUsed: row.githubEvidenceUsed,
    repoOwnershipVerified: row.repoOwnershipVerified,
  };
}

export async function loadScoringInput(buildId: string): Promise<{ input: ScoringInput; rubric: Awaited<ReturnType<typeof getActiveRubric>> }> {
  const buildRows = await db.select().from(build).where(eq(build.id, buildId)).limit(1);
  const row = buildRows[0];
  if (!row) throw new Error("Build not found");

  const [submitter, contributions, attestations, artifactRows, githubRows, rubric] = await Promise.all([
    db.select().from(user).where(eq(user.id, row.submittedBy)).limit(1),
    db.select().from(buildContribution).where(eq(buildContribution.buildId, buildId)),
    db.select().from(attestation).where(eq(attestation.buildId, buildId)),
    db.select().from(buildArtifact).where(eq(buildArtifact.buildId, buildId)),
    db.select().from(githubEvidence).where(eq(githubEvidence.buildId, buildId)),
    getActiveRubric(),
  ]);

  const contributionIds = contributions.map((c) => c.id);
  const evidenceRows = contributionIds.length
    ? await db
        .select()
        .from(evidenceItem)
        .where(or(eq(evidenceItem.buildId, buildId), inArray(evidenceItem.contributionId, contributionIds)))
    : await db.select().from(evidenceItem).where(eq(evidenceItem.buildId, buildId));

  const attestationsForInput: ScoringAttestation[] = attestations.map((a) => ({
    criterionCode: a.criterionCode,
    reviewerId: a.reviewerId,
    level: a.level,
    rationale: a.rationale,
  }));

  return {
    input: {
      build: toScoringBuild(row),
      contributions: contributions.map((c) => ({ userId: c.userId, role: c.role, statement: c.statement })),
      attestations: attestationsForInput,
      evidence: evidenceRows.map((e) => ({ kind: e.kind, source: e.source, url: e.url, label: e.label })),
      artifacts: artifactRows.map((a) => ({ filename: a.filename, contentType: a.contentType, sha256: a.sha256 })),
      githubEvidenceCount: row.githubEvidenceUsed ? githubRows.filter((item) => item.metadataJson?.demo !== true).length : 0,
      submitterEmailVerified: Boolean(submitter[0]?.emailVerified),
    },
    rubric,
  };
}

export async function scoreAndPersist(buildId: string, actorId: string | null = null) {
  const { input, rubric } = await loadScoringInput(buildId);
  const rubricErrors = validateRubric(rubric.criteria);
  if (rubricErrors.length > 0) throw new Error("Active rubric is invalid: " + rubricErrors.join("; "));
  const result = scoreBuild(input, rubric.criteria);
  const context = await requestContext();

  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(scoringRun)
      .values({
        buildId,
        rubricVersionId: rubric.version.id,
        evidenceSnapshotHash: result.evidenceSnapshotHash,
        engineVersion: RUBRIC_ENGINE_VERSION,
        status: "succeeded",
        confidence: result.confidence,
        flagsJson: result.flags,
        basePoints: result.basePoints,
        bonusPoints: result.bonusPoints,
        totalPoints: result.totalPoints,
        completedAt: new Date(),
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length === 0) {
      const existing = await tx
        .select({ event: scoreEvent })
        .from(scoreEvent)
        .innerJoin(scoringRun, eq(scoreEvent.scoringRunId, scoringRun.id))
        .where(and(eq(scoringRun.buildId, buildId), eq(scoringRun.evidenceSnapshotHash, result.evidenceSnapshotHash)))
        .orderBy(desc(scoreEvent.createdAt))
        .limit(1);
      if (existing[0]) return existing[0].event;
      throw new Error("Scoring run already exists but no score event was found");
    }

    const run = inserted[0];
    const criterionByCode = new Map(rubric.records.map((c) => [c.code, c]));
    for (const item of result.items) {
      const criterion = criterionByCode.get(item.code);
      if (!criterion) throw new Error(`Criterion ${item.code} is missing from the active rubric`);
      await tx.insert(scoreItem).values({
        scoringRunId: run.id,
        criterionId: criterion.id,
        code: item.code,
        points: item.points,
        maxPoints: item.maxPoints,
        level: item.level,
        rationale: item.rationale,
        judgment: item.judgment,
        reviewerId: item.reviewerId,
        evidenceRefsJson: item.evidenceRefs,
      });
    }

    const eventRows = await tx
      .insert(scoreEvent)
      .values({
        scoringRunId: run.id,
        buildId,
        eventType: "initial",
        status: result.status,
        basePoints: result.basePoints,
        bonusPoints: result.bonusPoints,
        totalPoints: result.totalPoints,
        confidence: result.confidence,
        flagsJson: result.flags,
        visibility: "private",
        actorId,
        reason: "Automatic scoring",
        publishedAt: new Date(),
      })
      .returning();
    const event = eventRows[0];

    await tx.update(build).set({ status: "scored", updatedAt: new Date() }).where(eq(build.id, buildId));
    await appendAuditEventTx(tx, {
      actorId,
      action: "score.created",
      entityType: "score_event",
      entityId: event.id,
      reason: "Automatic scoring",
      after: {
        buildId,
        totalPoints: result.totalPoints,
        basePoints: result.basePoints,
        bonusPoints: result.bonusPoints,
        status: result.status,
        confidence: result.confidence,
        rubricVersion: result.rubricVersion,
      },
      requestId: context.requestId,
      ipHash: context.ipHash,
    });
    return event;
  });
}

export async function getLatestScore(buildId: string) {
  const rows = await db
    .select({ event: scoreEvent, run: scoringRun })
    .from(scoreEvent)
    .innerJoin(scoringRun, eq(scoreEvent.scoringRunId, scoringRun.id))
    .where(eq(scoreEvent.buildId, buildId))
    .orderBy(desc(sql`case when ${scoreEvent.eventType} = 'correction' then 1 else 0 end`), desc(scoreEvent.createdAt))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const items = await db.select().from(scoreItem).where(eq(scoreItem.scoringRunId, row.run.id)).orderBy(scoreItem.code);
  return { ...row, items };
}