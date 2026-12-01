"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { account, build, consent, dataRequest, githubEvidence, githubInstallation, githubRepository, profile } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";
import { createState, githubAppConfigured, githubAppSlug, githubIdentity, pullEvidence, setStateCookie } from "@/lib/github-app";
import { scoreAndPersist } from "@/lib/scoring-service";
import { enforceRateLimit } from "@/lib/rate-limit";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  headline: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(1200).optional(),
  school: z.string().trim().max(160).optional(),
  major: z.string().trim().max(120).optional(),
  skills: z.string().trim().max(300).optional(),
  goals: z.string().trim().max(1000).optional(),
  hoursPerWeek: z.coerce.number().int().min(0).max(80).optional(),
  timezone: z.string().trim().max(80).optional(),
});

export async function updateProfile(formData: FormData) {
  const current = await requireOnboarded();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect("/settings?error=profile");
  const data = parsed.data;
  const skills = data.skills ? data.skills.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 12) : [];
  await db.transaction(async (tx) => {
    await tx.update(profile).set({ headline: data.headline || null, bio: data.bio || null, school: data.school || null, major: data.major || null, skills, goals: data.goals || null, availabilityHours: data.hoursPerWeek ?? 0, timezone: data.timezone || "UTC", updatedAt: new Date() }).where(eq(profile.userId, current.user.id));
  });
  await appendAuditEvent({ actorId: current.user.id, action: "profile.updated", entityType: "profile", entityId: current.user.id, after: { skills } });
  revalidatePath("/settings");
  redirect("/settings?saved=1");
}

export async function requestExport() {
  const current = await requireOnboarded();
  await enforceRateLimit("data:export-request:" + current.user.id, 5, 60 * 60 * 1000);
  const dueAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await db.insert(dataRequest).values({ userId: current.user.id, kind: "export", dueAt }).onConflictDoNothing();
  await appendAuditEvent({ actorId: current.user.id, action: "data.export_requested", entityType: "data_request", entityId: current.user.id, after: { dueAt: dueAt.toISOString() } });
  revalidatePath("/settings");
  redirect("/settings?export=1");
}

export async function requestDeletion(formData: FormData) {
  const current = await requireOnboarded();
  await enforceRateLimit("data:delete-request:" + current.user.id, 10, 24 * 60 * 60 * 1000);
  const confirmation = z.literal("DELETE").safeParse(formData.get("confirm"));
  if (!confirmation.success) redirect("/settings?error=delete-confirm");
  const dueAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await db.insert(dataRequest).values({ userId: current.user.id, kind: "delete", dueAt }).onConflictDoNothing();
  await appendAuditEvent({ actorId: current.user.id, action: "account.deletion_requested", entityType: "data_request", entityId: current.user.id, reason: "Student requested deletion; 30-day cooling-off period.", after: { dueAt: dueAt.toISOString() } });
  revalidatePath("/settings");
  redirect("/settings?deletion=1");
}

export async function cancelDataRequest(requestId: string) {
  const current = await requireOnboarded();
  await enforceRateLimit("data:request-cancel:" + current.user.id, 20, 60 * 60 * 1000);
  const rows = await db.select().from(dataRequest).where(and(eq(dataRequest.id, requestId), eq(dataRequest.userId, current.user.id), inArray(dataRequest.status, ["queued", "running"]))).limit(1);
  if (!rows[0]) throw new Error("Request not found");
  await db.update(dataRequest).set({ status: "cancelled", cancelledAt: new Date() }).where(eq(dataRequest.id, requestId));
  await appendAuditEvent({ actorId: current.user.id, action: "data.request_cancelled", entityType: "data_request", entityId: requestId });
  revalidatePath("/settings");
}

export async function recordGithubEvidenceConsent(formData: FormData) {
  const current = await requireOnboarded();
  if (formData.get("agree") !== "on") redirect("/settings?error=github-consent");
  await db.update(consent).set({ revokedAt: new Date() }).where(and(eq(consent.userId, current.user.id), eq(consent.kind, "github_evidence"), isNull(consent.revokedAt)));
  await db.insert(consent).values({ userId: current.user.id, kind: "github_evidence", policyVersion: "2026-11-30" });
  await appendAuditEvent({ actorId: current.user.id, action: "consent.github_evidence_granted", entityType: "consent", entityId: current.user.id, after: { policyVersion: "2026-11-30" } });
  revalidatePath("/settings");
  revalidatePath("/settings/github");
  redirect("/settings/github?consent=1");
}

async function purgeGithubEvidence(userId: string) {
  const buildRows = await db.select({ id: build.id }).from(build).where(eq(build.submittedBy, userId));
  const buildIds = buildRows.map((row) => row.id);
  const installs = await db.select({ id: githubInstallation.id }).from(githubInstallation).where(eq(githubInstallation.userId, userId));
  const installationIds = installs.map((row) => row.id);
  const repositories = installationIds.length > 0 ? await db.select({ id: githubRepository.id }).from(githubRepository).where(inArray(githubRepository.installationId, installationIds)) : [];
  const repositoryIds = repositories.map((row) => row.id);
  await db.transaction(async (tx) => {
    if (buildIds.length > 0 && repositoryIds.length > 0) await tx.delete(githubEvidence).where(or(inArray(githubEvidence.buildId, buildIds), inArray(githubEvidence.repositoryId, repositoryIds)));
    else if (buildIds.length > 0) await tx.delete(githubEvidence).where(inArray(githubEvidence.buildId, buildIds));
    else if (repositoryIds.length > 0) await tx.delete(githubEvidence).where(inArray(githubEvidence.repositoryId, repositoryIds));
    if (buildIds.length > 0) await tx.update(build).set({ githubEvidenceUsed: false, repoOwnershipVerified: false, updatedAt: new Date() }).where(inArray(build.id, buildIds));
    if (installationIds.length > 0) await tx.update(githubInstallation).set({ status: "revoked", revokedAt: new Date() }).where(inArray(githubInstallation.id, installationIds));
  });
  return buildIds;
}

export async function revokeGithubEvidenceConsent() {
  const current = await requireOnboarded();
  const buildIds = await purgeGithubEvidence(current.user.id);
  await db.update(consent).set({ revokedAt: new Date() }).where(and(eq(consent.userId, current.user.id), eq(consent.kind, "github_evidence"), isNull(consent.revokedAt)));
  for (const buildId of buildIds) await scoreAndPersist(buildId, current.user.id);
  await appendAuditEvent({ actorId: current.user.id, action: "consent.github_evidence_revoked", entityType: "consent", entityId: current.user.id, reason: "GitHub evidence and connected repository records were removed.", after: { buildsRescored: buildIds.length } });
  revalidatePath("/settings");
  revalidatePath("/settings/github");
  redirect("/settings?github=revoked");
}

export async function recordLinkConsent(provider: "google" | "github") {
  const current = await requireOnboarded();
  await db.update(consent).set({ revokedAt: new Date() }).where(and(eq(consent.userId, current.user.id), eq(consent.kind, "account_link_" + provider), isNull(consent.revokedAt)));
  await db.insert(consent).values({ userId: current.user.id, kind: "account_link_" + provider, policyVersion: "2026-11-30" });
  await appendAuditEvent({ actorId: current.user.id, action: "consent.account_link_intent", entityType: "consent", entityId: current.user.id, after: { provider } });
}

async function githubConsentActive(userId: string) {
  const rows = await db.select({ id: consent.id }).from(consent).where(and(eq(consent.userId, userId), eq(consent.kind, "github_evidence"), isNull(consent.revokedAt))).limit(1);
  return Boolean(rows[0]);
}

async function ownedBuild(buildId: string, userId: string) {
  const rows = await db.select().from(build).where(and(eq(build.id, buildId), eq(build.submittedBy, userId))).limit(1);
  return rows[0];
}

export async function startGithubInstall(buildId: string) {
  const current = await requireOnboarded();
  if (!(await githubConsentActive(current.user.id))) redirect("/settings/github?error=consent");
  if (!githubAppConfigured()) redirect("/settings/github?error=not-configured");
  if (!(await ownedBuild(buildId, current.user.id))) throw new Error("Build not found");
  const state = createState(buildId, current.user.id);
  await setStateCookie(state);
  redirect("https://github.com/apps/" + githubAppSlug() + "/installations/new?state=" + encodeURIComponent(state.state));
}

export async function syncGithubEvidence(buildId: string, repositoryId: string) {
  const current = await requireOnboarded();
  if (!(await githubConsentActive(current.user.id))) redirect("/settings/github?error=consent");
  if (!(await ownedBuild(buildId, current.user.id))) throw new Error("Build not found");
  const rows = await db.select({ repository: githubRepository, installation: githubInstallation }).from(githubRepository).innerJoin(githubInstallation, eq(githubRepository.installationId, githubInstallation.id)).where(and(eq(githubRepository.id, repositoryId), eq(githubInstallation.userId, current.user.id), isNull(githubInstallation.revokedAt))).limit(1);
  const row = rows[0];
  if (!row) throw new Error("Repository connection not found");
  const githubAccount = await db.select({ accessToken: account.accessToken }).from(account).where(and(eq(account.userId, current.user.id), eq(account.providerId, "github"))).limit(1);
  const authorToken = githubAccount[0]?.accessToken;
  if (!authorToken) redirect("/settings/github?error=github-account");
  let authorLogin: string;
  try { authorLogin = await githubIdentity(authorToken); } catch { redirect("/settings/github?error=github-account"); }
  const token = await (await import("@/lib/github-app")).installationToken(String(row.installation.installationId));
  const records = await pullEvidence(row.repository.fullName, token, authorLogin);
  for (const record of records) {
    await db.insert(githubEvidence).values({ repositoryId: row.repository.id, buildId, kind: record.kind, externalId: record.externalId, title: record.title, url: record.url, occurredAt: record.occurredAt, metadataJson: record.metadata }).onConflictDoNothing();
  }
  await db.update(build).set({ repoUrl: "https://github.com/" + row.repository.fullName, repoOwnershipVerified: false, githubEvidenceUsed: records.length > 0, updatedAt: new Date() }).where(eq(build.id, buildId));
  await db.update(githubRepository).set({ selected: true }).where(eq(githubRepository.id, row.repository.id));
  await appendAuditEvent({ actorId: current.user.id, action: "github.evidence_synced", entityType: "build", entityId: buildId, after: { repository: row.repository.fullName, count: records.length, authorLogin, authorshipVerified: true, repositoryOwnershipVerified: false } });
  await scoreAndPersist(buildId, current.user.id);
  revalidatePath("/settings/github");
  revalidatePath("/builds/" + buildId);
  redirect("/settings/github?synced=1");
}

export async function disconnectGithub(installationId: string) {
  const current = await requireOnboarded();
  const rows = await db.select().from(githubInstallation).where(and(eq(githubInstallation.id, installationId), eq(githubInstallation.userId, current.user.id))).limit(1);
  if (!rows[0]) throw new Error("Connection not found");
  const buildIds = await purgeGithubEvidence(current.user.id);
  for (const buildId of buildIds) await scoreAndPersist(buildId, current.user.id);
  await appendAuditEvent({ actorId: current.user.id, action: "github.installation_revoked", entityType: "github_installation", entityId: installationId, after: { buildsRescored: buildIds.length } });
  revalidatePath("/settings/github");
  redirect("/settings/github?disconnected=1");
}

export async function seedGithubDemo(buildId: string) {
  const current = await requireOnboarded();
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") throw new Error("Demo fixtures are disabled");
  if (!(await githubConsentActive(current.user.id))) redirect("/settings/github?error=consent");
  const item = await ownedBuild(buildId, current.user.id);
  if (!item) throw new Error("Build not found");
  const demoId = -Math.floor(Date.now() / 1000);
  const [installation] = await db.insert(githubInstallation).values({ userId: current.user.id, installationId: demoId, accountLogin: "novara-demo", accountType: "Organization", status: "demo" }).onConflictDoNothing().returning();
  const installationRow = installation ?? (await db.select().from(githubInstallation).where(eq(githubInstallation.installationId, demoId)).limit(1))[0];
  if (!installationRow) throw new Error("Could not create the demo connection");
  const [repository] = await db.insert(githubRepository).values({ installationId: installationRow.id, repoId: demoId, fullName: "novara-demo/studybuddy", private: true, defaultBranch: "main", selected: true }).onConflictDoNothing().returning();
  const repoRow = repository ?? (await db.select().from(githubRepository).where(eq(githubRepository.repoId, demoId)).limit(1))[0];
  if (!repoRow) throw new Error("Could not create the demo repository");
  await db.insert(githubEvidence).values({ repositoryId: repoRow.id, buildId, kind: "pull_request", externalId: "demo-pr-1", title: "#12 Demo: accessible session reminders", url: "https://github.com/novara-demo/studybuddy/pull/12", metadataJson: { demo: true, author: "demo", merged: true } }).onConflictDoNothing();
  await db.insert(githubEvidence).values({ repositoryId: repoRow.id, buildId, kind: "check_run", externalId: "demo-check-1", title: "accessibility (passed)", url: "https://github.com/novara-demo/studybuddy/actions", metadataJson: { demo: true, conclusion: "success" } }).onConflictDoNothing();
  await appendAuditEvent({ actorId: current.user.id, action: "github.demo_fixture_created", entityType: "build", entityId: buildId, reason: "Local demo fixture; excluded from scoring.", after: { repository: repoRow.fullName } });
  await scoreAndPersist(buildId, current.user.id);
  revalidatePath("/settings/github");
  redirect("/settings/github?demo=1");
}

export async function syncGithubForBuild(repositoryId: string, formData: FormData) {
  const buildId = String(formData.get("buildId") ?? "");
  if (!buildId) redirect("/settings/github?error=build");
  await syncGithubEvidence(buildId, repositoryId);
}