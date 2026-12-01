import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import {
  adminCapability,
  membership,
  profile,
  projectMember,
  supportCase,
  user,
} from "@/db/schema";

export type Capability =
  | "user.manage"
  | "score.correct"
  | "score.correct.approve"
  | "rubric.publish"
  | "moderation.manage"
  | "support.access"
  | "retention.manage";

export const getSession = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const [profileRow, capabilities] = await Promise.all([
    db.select().from(profile).where(eq(profile.userId, session.user.id)).limit(1),
    db.select().from(adminCapability).where(eq(adminCapability.userId, session.user.id)),
  ]);

  return {
    session: session.session,
    user: session.user,
    profile: profileRow[0] ?? null,
    capabilities: capabilities.map((row) => row.capability),
  };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getSession>>>;

export async function requireUser(): Promise<CurrentUser> {
  const current = await getSession();
  if (!current) redirect("/login");
  return current;
}

export async function requireOnboarded(): Promise<CurrentUser> {
  const current = await requireUser();
  if (!current.profile?.onboardingCompletedAt) redirect("/onboarding");
  return current;
}

export function hasCapability(current: CurrentUser, capability: Capability): boolean {
  return current.capabilities.includes(capability);
}

export async function requireCapability(capability: Capability): Promise<CurrentUser> {
  const current = await requireUser();
  if (!hasCapability(current, capability)) redirect("/dashboard?denied=1");
  return current;
}

export async function getMemberships(userId: string) {
  return db.select().from(membership).where(eq(membership.userId, userId));
}

export async function isProjectMember(projectId: string, userId: string) {
  const rows = await db
    .select({ id: projectMember.id })
    .from(projectMember)
    .where(and(eq(projectMember.projectId, projectId), eq(projectMember.userId, userId)))
    .limit(1);
  return rows.length > 0;
}

export async function canAccessSupportCase(caseId: string, current: CurrentUser) {
  const rows = await db.select().from(supportCase).where(eq(supportCase.id, caseId)).limit(1);
  const item = rows[0];
  if (!item) return null;
  if (item.openedBy === current.user.id || item.subjectUserId === current.user.id) return item;
  if (hasCapability(current, "support.access") || hasCapability(current, "moderation.manage")) return item;
  return null;
}

export async function getUserById(userId: string) {
  const rows = await db.select().from(user).where(eq(user.id, userId)).limit(1);
  return rows[0] ?? null;
}
