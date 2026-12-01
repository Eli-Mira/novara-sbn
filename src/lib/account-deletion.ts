import { randomUUID } from "node:crypto";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  account, build, buildArtifact, buildContribution, cadenceEntry, consent, dataRequest, emailOutbox,
  membership, notification, portfolioCase, profile, project, projectIdea, projectMember, scoreAppeal,
  session, studio, supportCase, supportUpdate, taskComment, user, verification,
} from "@/db/schema";
import { deleteObject } from "@/lib/storage";
import { appendAuditEventTx } from "@/lib/audit";

/**
 * Erases a student's identifying data and authored personal content while
 * keeping the opaque user id so the append-only audit hash chain stays valid.
 * Shared studios/projects stay with the pseudonymous row; owned work, profiles,
 * OAuth accounts, sessions, consents, support notes, and storage are removed.
 * Queued email and verification rows are cleaned up in the same transaction.
 */
export async function deleteAccount(userId: string) {
  const rows = await db.select().from(user).where(eq(user.id, userId)).limit(1);
  const target = rows[0];
  if (!target) throw new Error("Account not found");
  if (target.name === "Deleted account") throw new Error("Account is already deleted");
  let ownedBuildIds: string[] = [];
  let storageKeys: string[] = [];

  await db.transaction(async (tx) => {
    const locked = await tx.select({ name: user.name }).from(user).where(eq(user.id, userId)).for("update");
    if (!locked[0] || locked[0].name === "Deleted account") throw new Error("Account is already deleted");

    // Read inside the lock so an artifact uploaded after the account check is
    // still included in both the database deletion and the storage cleanup.
    const ownedBuilds = await tx.select({ id: build.id }).from(build).where(eq(build.submittedBy, userId));
    ownedBuildIds = ownedBuilds.map((row) => row.id);
    const artifacts = ownedBuildIds.length > 0
      ? await tx.select({ storageKey: buildArtifact.storageKey }).from(buildArtifact).where(inArray(buildArtifact.buildId, ownedBuildIds))
      : [];
    const uploaded = await tx.select({ storageKey: buildArtifact.storageKey }).from(buildArtifact).where(eq(buildArtifact.uploadedBy, userId));
    storageKeys = [...new Set([...artifacts, ...uploaded].map((row) => row.storageKey))];
    const ownedStudios = await tx.select({ id: studio.id }).from(studio).where(eq(studio.createdBy, userId));
    for (const room of ownedStudios) {
      const remaining = await tx.select({ id: membership.id }).from(membership).where(and(eq(membership.studioId, room.id), eq(membership.status, "active"), ne(membership.userId, userId)));
      if (remaining.length === 0) await tx.delete(studio).where(eq(studio.id, room.id));
    }

    const ownedProjects = await tx.select({ id: project.id }).from(project).where(eq(project.createdBy, userId));
    for (const item of ownedProjects) {
      const others = await tx.select({ id: projectMember.id }).from(projectMember).where(and(eq(projectMember.projectId, item.id), ne(projectMember.userId, userId)));
      if (others.length === 0) await tx.delete(project).where(eq(project.id, item.id));
    }

    await tx.delete(scoreAppeal).where(eq(scoreAppeal.userId, userId));
    await tx.delete(portfolioCase).where(eq(portfolioCase.userId, userId));
    await tx.delete(build).where(eq(build.submittedBy, userId));
    await tx.delete(buildArtifact).where(eq(buildArtifact.uploadedBy, userId));
    await tx.delete(buildContribution).where(eq(buildContribution.userId, userId));
    await tx.delete(taskComment).where(eq(taskComment.authorId, userId));
    await tx.delete(cadenceEntry).where(eq(cadenceEntry.authorId, userId));
    await tx.delete(projectIdea).where(eq(projectIdea.createdBy, userId));
    await tx.delete(supportCase).where(eq(supportCase.subjectUserId, userId));
    await tx.delete(supportUpdate).where(eq(supportUpdate.authorId, userId));
    await tx.delete(profile).where(eq(profile.userId, userId));
    await tx.delete(consent).where(eq(consent.userId, userId));
    await tx.delete(notification).where(eq(notification.userId, userId));
    await tx.delete(dataRequest).where(eq(dataRequest.userId, userId));
    await tx.delete(membership).where(eq(membership.userId, userId));
    await tx.delete(projectMember).where(eq(projectMember.userId, userId));
    await tx.delete(emailOutbox).where(eq(emailOutbox.to, target.email));
    await tx.delete(verification).where(eq(verification.identifier, target.email));
    await tx.delete(session).where(eq(session.userId, userId));
    await tx.delete(account).where(eq(account.userId, userId));

    await tx.update(user).set({
      name: "Deleted account",
      email: "deleted-" + randomUUID() + "@invalid.local",
      emailVerified: false,
      image: null,
      role: "student",
      updatedAt: new Date(),
    }).where(eq(user.id, userId));
    await appendAuditEventTx(tx, { actorId: null, action: "account.deleted", entityType: "user", entityId: userId, reason: "Student-requested account deletion.", after: { buildsDeleted: ownedBuildIds.length, artifactsDeleted: storageKeys.length } });
  });

  const failures: string[] = [];
  for (const key of storageKeys) {
    try { await deleteObject(key); } catch { failures.push(key); }
  }
  return { email: target.email, tombstoneId: userId, buildsDeleted: ownedBuildIds.length, artifactsDeleted: storageKeys.length, storageFailures: failures };
}