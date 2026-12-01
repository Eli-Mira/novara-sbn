import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { attestation, auditEvent, build, buildArtifact, buildContribution, consent, dataRequest, evidenceItem, githubEvidence, notification, portfolioCase, profile, project, projectMember, scoreAppeal, scoreEvent, supportCase, supportUpdate } from "@/db/schema";
import { getSession } from "@/lib/session";
import { allowRequest } from "@/lib/rate-limit";

export async function GET() {
  const current = await getSession();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await allowRequest("data:export-download:" + current.user.id, 10, 60 * 60 * 1000))) return NextResponse.json({ error: "Too many exports. Try again later." }, { status: 429 });
  const uid = current.user.id;
  const [profileRows, builds, contributions, evidence, projects, memberships, scores, portfolios, consents, requests, artifacts, appeals, attestations, github, cases] = await Promise.all([
    db.select().from(profile).where(eq(profile.userId, uid)),
    db.select().from(build).where(eq(build.submittedBy, uid)),
    db.select().from(buildContribution).where(eq(buildContribution.userId, uid)),
    db.select().from(evidenceItem).innerJoin(build, eq(evidenceItem.buildId, build.id)).where(eq(build.submittedBy, uid)),
    db.select({ project }).from(projectMember).innerJoin(project, eq(projectMember.projectId, project.id)).where(eq(projectMember.userId, uid)),
    db.select().from(projectMember).where(eq(projectMember.userId, uid)),
    db.select().from(scoreEvent).innerJoin(build, eq(scoreEvent.buildId, build.id)).where(eq(build.submittedBy, uid)),
    db.select().from(portfolioCase).where(eq(portfolioCase.userId, uid)),
    db.select().from(consent).where(eq(consent.userId, uid)),
    db.select().from(dataRequest).where(eq(dataRequest.userId, uid)),
    db.select().from(buildArtifact).innerJoin(build, eq(buildArtifact.buildId, build.id)).where(eq(build.submittedBy, uid)),
    db.select().from(scoreAppeal).where(eq(scoreAppeal.userId, uid)),
    db.select().from(attestation).innerJoin(build, eq(attestation.buildId, build.id)).where(eq(build.submittedBy, uid)),
    db.select().from(githubEvidence).innerJoin(build, eq(githubEvidence.buildId, build.id)).where(eq(build.submittedBy, uid)),
    db.select().from(supportCase).where(eq(supportCase.subjectUserId, uid)),
  ]);
  const caseIds = cases.map((row) => row.id);
  const [updates, notices, audit] = await Promise.all([
    caseIds.length > 0 ? db.select().from(supportUpdate).where(inArray(supportUpdate.caseId, caseIds)) : [],
    db.select().from(notification).where(eq(notification.userId, uid)),
    db.select().from(auditEvent).where(eq(auditEvent.actorId, uid)),
  ]);
  await db.update(dataRequest).set({ status: "completed", completedAt: new Date() }).where(and(eq(dataRequest.userId, uid), eq(dataRequest.kind, "export"), inArray(dataRequest.status, ["queued", "running"])));
  const payload = { exportedAt: new Date().toISOString(), account: { id: uid, name: current.user.name, email: current.user.email, emailVerified: current.user.emailVerified, createdAt: current.user.createdAt }, profile: profileRows[0] ?? null, builds, contributions, evidence: evidence.map((row) => row.evidence_item), projects: projects.map((row) => row.project), memberships, scores, portfolios, consents, dataRequests: requests, artifacts: artifacts.map((row) => row.build_artifact), appeals, attestations: attestations.map((row) => row.attestation), githubEvidence: github.map((row) => row.github_evidence), supportCases: cases, supportUpdates: updates, notifications: notices, auditEvents: audit, note: "This export includes your account record and your own support conversation. It excludes other people's data, reviewer-private evidence you do not own, and security/rate-limit logs retained for abuse prevention. Ask the privacy owner if you need those reviewed." };
  return new NextResponse(JSON.stringify(payload, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="novara-export-' + new Date().toISOString().slice(0, 10) + '.json"', "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}