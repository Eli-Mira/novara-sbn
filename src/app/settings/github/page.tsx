import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { ArrowLeft, Github, ShieldCheck, Unplug } from "lucide-react";
import { db } from "@/db";
import { build, consent, githubEvidence, githubInstallation, githubRepository } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { githubAppConfigured } from "@/lib/github-app";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { disconnectGithub, recordGithubEvidenceConsent, seedGithubDemo, startGithubInstall, syncGithubForBuild } from "../actions";

export const metadata: Metadata = { title: "GitHub evidence" };

export default async function GithubSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const current = await requireOnboarded();
  const flags = await searchParams;
  const consentRows = await db.select().from(consent).where(and(eq(consent.userId, current.user.id), eq(consent.kind, "github_evidence"), isNull(consent.revokedAt))).limit(1);
  const consented = Boolean(consentRows[0]);
  const builds = await db.select().from(build).where(eq(build.submittedBy, current.user.id)).orderBy(desc(build.createdAt));
  const installations = await db.select().from(githubInstallation).where(and(eq(githubInstallation.userId, current.user.id), inArray(githubInstallation.status, ["active", "demo"])));
  const repos = installations.length > 0 ? await db.select().from(githubRepository).where(inArray(githubRepository.installationId, installations.map((item) => item.id))) : [];
  const evidence = builds.length > 0 ? await db.select().from(githubEvidence).where(inArray(githubEvidence.buildId, builds.map((item) => item.id))) : [];
  const configured = githubAppConfigured();
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  return (
    <div className="container-page max-w-4xl py-8 md:py-10">
      <Link href="/settings" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to settings</Link>
      <div className="mb-5"><p className="eyebrow mb-1">Separate consent</p><h1 className="text-3xl font-bold tracking-tight">GitHub evidence</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#645a6d]">GitHub sign-in and repository evidence are independent. Connecting an App is read-only, scoped to repositories you choose, and used as supporting evidence. We never score raw commit counts or lines of code.</p></div>
      {flags.consent ? <div role="status" className="mb-4 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">Evidence consent recorded. Connecting an App is a separate step.</div> : null}
      {flags.connected ? <div role="status" className="mb-4 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">GitHub App connected. Select a repository for a build to sync evidence.</div> : null}
      {flags.synced ? <div role="status" className="mb-4 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">Evidence synced and re-scored. GitHub can add at most 10 supporting base points.</div> : null}
      {flags.demo ? <div role="status" className="mb-4 rounded-xl border border-[#d9cdf2] bg-[#f2e9f7] p-3 text-sm text-[#4d3870]">Demo fixture created. It is visibly marked demo and excluded from scoring.</div> : null}
      {flags.disconnected ? <div role="status" className="mb-4 rounded-xl border border-[#e2d5e2] bg-[#f7f0f7] p-3 text-sm">Connection revoked. Existing audit records remain.</div> : null}
      {flags.error ? <div role="alert" className="mb-4 rounded-xl border border-[#efbaba] bg-[#ffe9e9] p-3 text-sm text-[#7c2727]">{flags.error === "consent" ? "Record evidence consent first." : flags.error === "not-configured" ? "The GitHub App is not configured in this environment." : flags.error === "github-account" ? "Link your GitHub account (not only the App) before syncing, so we can confirm authorship." : "The GitHub connection could not be completed. Nothing was changed."}</div> : null}

      {!consented ? <Card className="border-[#d9cdf2]"><p className="text-sm font-bold">Evidence consent is required</p><p className="mt-1 text-sm leading-relaxed text-[#645a6d]">You can revoke this separately from GitHub sign-in. Revoking removes attached GitHub evidence and re-scores affected builds. The audit entry remains.</p><form action={recordGithubEvidenceConsent} className="mt-3 space-y-2"><label className="flex items-start gap-2 text-xs"><input type="checkbox" name="agree" required className="mt-0.5 accent-[#2e2535]" />I consent to read-only repository metadata being used as evidence for builds I choose. I can revoke this at any time.</label><Button type="submit" size="sm" variant="outline">Record consent</Button></form></Card> : <div className="space-y-5">
        <Card><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="eyebrow mb-1">Connection</p><h2 className="text-lg font-bold">{configured ? "GitHub App is configured" : "GitHub App is not configured"}</h2><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">{configured ? "Install the App on the account that owns the repository. The App requests read-only metadata." : "Local pilot uses a visible demo fixture. To enable real evidence, set GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY, and GITHUB_APP_SLUG for a Novara-owned GitHub App."}</p></div><Badge tone={configured ? "good" : "warn"}>{configured ? "ready" : "demo only"}</Badge></div></Card>

        <Card><p className="eyebrow mb-2">Your builds</p>{builds.length === 0 ? <p className="text-sm text-[#645a6d]">Submit a build first.</p> : <ul className="space-y-2">{builds.map((item) => { const count = evidence.filter((row) => row.buildId === item.id && row.metadataJson?.demo !== true).length; return <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2d5e2] p-3"><div><p className="text-sm font-semibold">{item.title}</p><p className="text-[11px] text-[#645a6d]">{item.repoUrl ?? "No repository linked"} · {count} evidence record(s)</p></div><div className="flex flex-wrap gap-2">{configured ? <form action={startGithubInstall.bind(null, item.id)}><Button type="submit" size="sm" variant="outline"><Github size={14} aria-hidden="true" />Connect App</Button></form> : demoMode ? <form action={seedGithubDemo.bind(null, item.id)}><Button type="submit" size="sm" variant="outline">Use demo fixture</Button></form> : null}</div></li>; })}</ul>}</Card>

        {installations.length > 0 ? <Card><p className="eyebrow mb-2">Repositories</p><div className="space-y-4">{installations.map((installation) => <div key={installation.id} className="rounded-lg border border-[#e2d5e2] p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold">{installation.accountLogin} <span className="pill">{installation.status}</span></p><p className="text-[11px] text-[#645a6d]">Installation {installation.installationId}</p></div><form action={disconnectGithub.bind(null, installation.id)}><Button type="submit" size="sm" variant="ghost"><Unplug size={13} aria-hidden="true" />Disconnect</Button></form></div><ul className="mt-3 space-y-2">{repos.filter((repo) => repo.installationId === installation.id).map((repo) => <li key={repo.id} className="rounded-lg border border-[#e2d5e2] bg-[#fffaf5] p-3"><p className="text-xs font-semibold">{repo.fullName} {repo.private ? <span className="pill">private</span> : null}</p>{installation.status === "demo" ? <p className="mt-1 text-[11px] text-[#645a6d]">Demo repository. Evidence is excluded from scoring.</p> : <form action={syncGithubForBuild.bind(null, repo.id)} className="mt-2 flex flex-wrap items-end gap-2"><label className="text-[11px] text-[#645a6d]" htmlFor={"build-" + repo.id}>Attach to</label><select id={"build-" + repo.id} name="buildId" required className="h-9 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-xs" defaultValue=""><option value="">Choose a build</option>{builds.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><Button type="submit" size="sm" variant="secondary">Sync evidence</Button></form>}</li>)}</ul></div>)}</div></Card> : null}
        <Card className="border-[#cfe3d6] bg-[#f2f8f3]"><ShieldCheck size={18} className="mb-2 text-[#27603b]" aria-hidden="true" /><p className="text-sm font-bold">What we read</p><ul className="mt-1 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#4c6153]"><li>Repository name and default branch.</li><li>Pull request titles, numbers, links, and authors for pull requests authored by your linked GitHub account.</li><li>We do not use repository-wide workflow/check results as proof of your authorship.</li><li>Nothing is scored by commit count or lines of code. GitHub evidence is capped at 10 base points.</li></ul></Card>
      </div>}
    </div>
  );
}