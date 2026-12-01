import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { build, githubInstallation, githubRepository } from "@/db/schema";
import { getSession } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";
import { clearStateCookie, installationDetails, installationRepositories, readStateCookie } from "@/lib/github-app";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const current = await getSession();
  if (!current) redirect("/login?next=/settings/github");
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const installationId = url.searchParams.get("installation_id") ?? "";
  const payload = await readStateCookie();
  await clearStateCookie();
  if (!payload || payload.state !== state || payload.userId !== current.user.id || !/^[0-9]+$/.test(installationId)) redirect("/settings/github?error=state");
  try {
    const details = await installationDetails(installationId);
    const { repositories } = await installationRepositories(installationId);
    const existing = await db.select().from(githubInstallation).where(eq(githubInstallation.installationId, Number(installationId))).limit(1);
    if (existing[0] && existing[0].userId !== current.user.id) redirect("/settings/github?error=claimed");
    let installation = existing[0];
    if (installation) {
      await db.update(githubInstallation).set({ accountLogin: details.account?.login ?? installation.accountLogin, accountType: details.account?.type ?? installation.accountType, status: "active", revokedAt: null }).where(eq(githubInstallation.id, installation.id));
    } else {
      [installation] = await db.insert(githubInstallation).values({ userId: current.user.id, installationId: Number(installationId), accountLogin: details.account?.login ?? "GitHub", accountType: details.account?.type ?? "Organization" }).returning();
    }
    for (const repo of repositories) {
      await db.insert(githubRepository).values({ installationId: installation.id, repoId: repo.id, fullName: repo.full_name, private: repo.private, defaultBranch: repo.default_branch }).onConflictDoNothing();
    }
    const chosen = repositories.find((repo) => payload.buildId && repo.full_name) ?? repositories[0];
    if (chosen) {
      const buildRows = await db.select().from(build).where(eq(build.id, payload.buildId)).limit(1);
      if (buildRows[0]?.submittedBy === current.user.id) {
        await db.update(build).set({ repoUrl: buildRows[0].repoUrl ?? chosen.html_url, updatedAt: new Date() }).where(eq(build.id, payload.buildId));
      }
    }
    await appendAuditEvent({ actorId: current.user.id, action: "github.installation_connected", entityType: "github_installation", entityId: installation.id, after: { account: details.account?.login ?? null, repositories: repositories.length } });
  } catch (error) {
    console.error("github_callback_failed", error instanceof Error ? error.message : "unknown");
    redirect("/settings/github?error=github");
  }
  redirect("/settings/github?connected=1");
}
