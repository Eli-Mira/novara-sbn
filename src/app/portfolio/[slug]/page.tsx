import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, or } from "drizzle-orm";
import { ArrowLeft, ExternalLink, EyeOff, Github, Globe2, Lock, RotateCcw, Trash2 } from "lucide-react";
import { db } from "@/db";
import { build, buildContribution, portfolioCase, project, user } from "@/db/schema";
import { getSession } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";
import { resolveEvidenceAccess } from "@/lib/evidence-access";
import { getActiveRubric, getLatestScore } from "@/lib/scoring-service";
import { Avatar, Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { deletePortfolio, setPortfolioVisibility } from "../actions";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const rows = await db.select({ title: portfolioCase.title, visibility: portfolioCase.visibility, revokedAt: portfolioCase.revokedAt }).from(portfolioCase).where(eq(portfolioCase.slug, slug)).limit(1);
  const row = rows[0];
  const visible = row && row.visibility !== "private" && !row.revokedAt;
  return { title: visible ? row.title : "Portfolio", robots: visible ? (row.visibility === "unlisted" ? { index: false, follow: false } : undefined) : { index: false, follow: false } };
}

export default async function PortfolioPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ created?: string }> }) {
  const current = await getSession();
  const { slug } = await params;
  const { created } = await searchParams;
  const rows = await db.select({ portfolio: portfolioCase, user, build, project }).from(portfolioCase).innerJoin(user, eq(portfolioCase.userId, user.id)).innerJoin(build, eq(portfolioCase.buildId, build.id)).innerJoin(project, eq(portfolioCase.projectId, project.id)).where(eq(portfolioCase.slug, slug)).limit(1);
  const row = rows[0];
  if (!row) notFound();
  const isOwner = current?.user.id === row.portfolio.userId;
  const restricted = row.portfolio.visibility === "private" || Boolean(row.portfolio.revokedAt);
  const access = restricted && current ? await resolveEvidenceAccess(current, row.build.id) : null;
  const reviewer = Boolean(access && access.mode !== "member");
  if (restricted && !isOwner && !reviewer) notFound();
  if (reviewer && access && access.mode !== "member") {
    await appendAuditEvent({ actorId: current!.user.id, action: "private_evidence.viewed", entityType: "portfolio_case", entityId: row.portfolio.id, reason: access.mode === "support_case" ? "Open support case " + access.referenceId : "Open appeal " + access.referenceId, after: { scope: access.mode, referenceId: access.referenceId, buildId: row.build.id } });
  }

  const [score, contributions, rubric] = await Promise.all([
    getLatestScore(row.build.id),
    db.select({ contribution: buildContribution, user }).from(buildContribution).innerJoin(user, eq(buildContribution.userId, user.id)).where(and(eq(buildContribution.buildId, row.build.id), or(eq(buildContribution.userId, row.portfolio.userId), eq(buildContribution.portfolioConsent, true)))),
    getActiveRubric(),
  ]);
  const criteria = new Map<string, (typeof rubric.criteria)[number]>(rubric.criteria.map((item) => [item.code, item]));
  const selected = score ? score.items.filter((item) => row.portfolio.selectedCriteria.includes(item.code)) : [];

  return (
    <div className="container-page max-w-4xl py-8 md:py-12">
      <Link href="/portfolio" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> All portfolios</Link>
      {created ? <div role="status" className="mb-4 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">Portfolio created. It is {row.portfolio.visibility}.</div> : null}
      {row.portfolio.revokedAt && (isOwner || reviewer) ? <div role="status" className="mb-4 rounded-xl border border-[#efd6b4] bg-[#fff4e3] p-3 text-sm text-[#8a5a2b]">This case was revoked on {formatDate(row.portfolio.revokedAt)}. Only you and reviewers can see it.</div> : null}
      <article>
        <header className="mb-7">
          <div className="mb-3 flex flex-wrap items-center gap-2"><Badge tone={row.portfolio.visibility === "public" ? "good" : "default"}>{row.portfolio.visibility === "public" ? <Globe2 size={12} aria-hidden="true" /> : row.portfolio.visibility === "unlisted" ? <EyeOff size={12} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}{row.portfolio.visibility}</Badge><span className="pill">{row.project.title}</span></div>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">{row.portfolio.title}</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-[#645a6d]">{row.portfolio.summary}</p>
          <div className="mt-4 flex items-center gap-3"><Avatar name={row.user.name} size={38} /><div><p className="text-sm font-semibold">{row.user.name}</p><p className="text-xs text-[#645a6d]">Published {formatDate(row.portfolio.publishedAt ?? row.portfolio.createdAt)}</p></div></div>
          <p className="mt-3 max-w-2xl text-xs leading-relaxed text-[#645a6d]">Portfolios are private by default. This case is {row.portfolio.visibility === "unlisted" ? "unlisted: only people with the link can read it, and the student can revoke it at any time." : row.portfolio.visibility === "public" ? "public because the student chose to share it. It can be made private again at any time." : "private."} The total score is never shown here.</p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold text-[#7c5c9e]">{row.build.repoUrl ? <a href={row.build.repoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1"><Github size={14} aria-hidden="true" />Repository <ExternalLink size={11} aria-hidden="true" /></a> : null}{row.build.demoUrl ? <a href={row.build.demoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1">Live demo <ExternalLink size={11} aria-hidden="true" /></a> : null}{row.build.docsUrl ? <a href={row.build.docsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1">Docs <ExternalLink size={11} aria-hidden="true" /></a> : null}</div>
        </header>

        <Card className="mb-6"><h2 className="text-lg font-bold">The story</h2><p className="mt-2 whitespace-pre-line text-sm leading-7 text-[#4c4154]">{row.portfolio.story}</p></Card>

        <Card className="mb-6"><h2 className="text-lg font-bold">What I did</h2><ul className="mt-3 space-y-3">{contributions.map(({ contribution, user: person }) => <li key={contribution.id} className="border-l-2 border-[#d9cdf2] pl-3"><p className="text-sm font-semibold">{person.name} · {contribution.role}</p><p className="mt-0.5 text-xs leading-relaxed text-[#645a6d]">{contribution.statement}</p></li>)}</ul>{contributions.length === 0 ? <p className="mt-2 text-xs text-[#645a6d]">Collaborator statements appear only after each person consents.</p> : null}</Card>

        {selected.length > 0 ? <Card className="mb-6"><h2 className="text-lg font-bold">Selected rubric criteria</h2><p className="mt-1 text-xs text-[#645a6d]">Only the criteria this student chose to explain. The total score is private and not shown.</p><div className="mt-4 space-y-4">{selected.map((item) => <div key={item.id} className="rounded-xl border border-[#e2d5e2] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-bold">{criteria.get(item.code)?.title ?? item.code}</p><Badge tone="info">Level {item.level} · {item.points}/{item.maxPoints}</Badge></div><p className="mt-2 text-xs leading-relaxed text-[#645a6d]">{item.rationale}</p></div>)}</div></Card> : null}

        <Card className="mb-6 bg-[#fffaf5]"><h2 className="text-lg font-bold">Known limitations</h2><p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#645a6d]">{row.build.knownLimitations}</p></Card>

        {isOwner ? (
          <Card className="border-[#d9cdf2] bg-[#f2e9f7]">
            <h2 className="text-sm font-bold">Manage this case</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <form action={setPortfolioVisibility.bind(null, row.portfolio.id)}><input type="hidden" name="visibility" value="unlisted" /><Button type="submit" size="sm" variant="outline">{row.portfolio.visibility === "unlisted" ? "Unlisted" : "Make unlisted"}</Button></form>
              <form action={setPortfolioVisibility.bind(null, row.portfolio.id)}><input type="hidden" name="visibility" value="public" /><Button type="submit" size="sm" variant="outline">Make public</Button></form>
              <form action={setPortfolioVisibility.bind(null, row.portfolio.id)}><input type="hidden" name="visibility" value="private" /><Button type="submit" size="sm" variant="outline"><RotateCcw size={13} aria-hidden="true" /> Revoke</Button></form>
              <form action={deletePortfolio.bind(null, row.portfolio.id)}><Button type="submit" size="sm" variant="danger"><Trash2 size={13} aria-hidden="true" /> Delete</Button></form>
            </div>
            <p className="mt-2 text-xs text-[#645a6d]">Deleting removes this case. It does not delete the underlying build or your account. Revoking is the softer option.</p>
          </Card>
        ) : null}
      </article>
    </div>
  );
}