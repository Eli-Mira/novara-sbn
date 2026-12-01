import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, ne } from "drizzle-orm";
import { ArrowRight, EyeOff, Globe2, Lock, Plus } from "lucide-react";
import { db } from "@/db";
import { build, buildContribution, portfolioCase, project, user } from "@/db/schema";
import { getSession } from "@/lib/session";
import { Avatar, Badge, Card, Empty } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { setContributionConsent } from "./actions";

export const metadata: Metadata = { title: "Portfolios" };

export default async function PortfolioIndexPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const current = await getSession();
  const { error } = await searchParams;
  const publicCases = await db.select({ portfolio: portfolioCase, user, build, project }).from(portfolioCase).innerJoin(user, eq(portfolioCase.userId, user.id)).innerJoin(build, eq(portfolioCase.buildId, build.id)).innerJoin(project, eq(portfolioCase.projectId, project.id)).where(eq(portfolioCase.visibility, "public")).orderBy(desc(portfolioCase.publishedAt)).limit(24);
  const mine = current ? await db.select({ portfolio: portfolioCase, build }).from(portfolioCase).innerJoin(build, eq(portfolioCase.buildId, build.id)).where(eq(portfolioCase.userId, current.user.id)).orderBy(desc(portfolioCase.updatedAt)) : [];
  const credits = current ? await db.select({ contribution: buildContribution, build }).from(buildContribution).innerJoin(build, eq(buildContribution.buildId, build.id)).where(and(eq(buildContribution.userId, current.user.id), ne(build.submittedBy, current.user.id))).orderBy(desc(buildContribution.createdAt)) : [];

  return (
    <div className="container-page max-w-6xl py-8 md:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl"><p className="eyebrow mb-2">Portfolios</p><h1 className="text-3xl font-bold tracking-tight md:text-4xl">Work that can speak for itself.</h1><p className="mt-2 text-sm leading-relaxed text-[#645a6d]">A portfolio is opt-in, private by default, and revocable. Only the criteria a student chooses are shown. Scores stay private unless shared separately.</p></div>
        {current ? <ButtonLink href="/portfolio/new" variant="secondary"><Plus size={16} aria-hidden="true" /> Make a portfolio</ButtonLink> : <ButtonLink href="/login?next=/portfolio" variant="outline">Sign in to build one</ButtonLink>}
      </div>
      {error ? <div role="alert" className="mb-5 rounded-xl border border-[#efbaba] bg-[#ffe9e9] p-4 text-sm text-[#7c2727]">We could not create that portfolio. Check the fields and try again.</div> : null}

      {current && mine.length > 0 ? (
        <section className="mb-10" aria-labelledby="my-portfolios">
          <div className="mb-3 flex items-end justify-between"><div><p className="eyebrow mb-1">Yours</p><h2 id="my-portfolios" className="text-xl font-bold">Your cases</h2></div><span className="text-xs text-[#645a6d]">Private, unlisted, or public</span></div>
          <div className="grid gap-3 md:grid-cols-2">
            {mine.map(({ portfolio, build: item }) => (
              <Card key={portfolio.id}>
                <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{portfolio.title}</h3><p className="mt-1 text-xs text-[#645a6d]">{item.title} · {formatDate(portfolio.updatedAt)}</p></div><Badge tone={portfolio.visibility === "public" ? "good" : portfolio.visibility === "unlisted" ? "info" : "default"}>{portfolio.visibility}</Badge></div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold text-[#7c5c9e]"><Link href={"/portfolio/" + portfolio.slug} className="underline underline-offset-2">View</Link><span className="inline-flex items-center gap-1 text-[#645a6d]">{portfolio.visibility === "public" ? <Globe2 size={12} aria-hidden="true" /> : portfolio.visibility === "unlisted" ? <EyeOff size={12} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}{portfolio.visibility === "unlisted" ? "Only people with the link" : portfolio.visibility === "private" ? "Only you" : "Listed publicly"}</span></div>
                <form action={"/portfolio/" + portfolio.slug} className="mt-2"><Link href={"/portfolio/" + portfolio.slug} className="text-xs text-[#645a6d]">Manage visibility on the case page →</Link></form>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {current && credits.length > 0 ? (
        <section className="mb-10" aria-labelledby="collaborator-credits">
          <div className="mb-3"><p className="eyebrow mb-1">Your credit</p><h2 id="collaborator-credits" className="text-xl font-bold">Collaborator statements</h2><p className="mt-1 text-xs text-[#645a6d]">A teammate can include your statement when they publish a portfolio. You choose whether to allow that; you can change it at any time.</p></div>
          <div className="space-y-3">{credits.map(({ contribution, build: item }) => <Card key={contribution.id}><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">{contribution.role}: {contribution.statement}</p><form action={setContributionConsent.bind(null, contribution.id)} className="mt-3 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-xs"><input type="checkbox" name="consent" defaultChecked={contribution.portfolioConsent} className="accent-[#2e2535]" />Allow my name and statement in this build&apos;s portfolio</label><Button type="submit" size="sm" variant="outline">Save choice</Button></form></Card>)}</div>
        </section>
      ) : null}

      <section aria-labelledby="public-portfolios">
        <div className="mb-3"><p className="eyebrow mb-1">Shared with care</p><h2 id="public-portfolios" className="text-xl font-bold">Public cases</h2></div>
        {publicCases.length === 0 ? <Empty title="No public portfolios yet">Unlisted cases are still reachable by link. Public cases appear here only when a student chooses.</Empty> : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {publicCases.map(({ portfolio, user: person, project: p }) => (
              <Link key={portfolio.id} href={"/portfolio/" + portfolio.slug} className="group card block transition hover:-translate-y-0.5">
                <div className="mb-3 flex items-center gap-2"><Avatar name={person.name} size={30} /><div><p className="text-xs font-semibold">{person.name}</p><p className="text-[11px] text-[#645a6d]">{p.title}</p></div></div>
                <h3 className="text-lg font-bold leading-tight group-hover:text-[#7c5c9e]">{portfolio.title}</h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#645a6d]">{portfolio.summary}</p>
                <p className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#7c5c9e]">Read the case <ArrowRight size={13} aria-hidden="true" /></p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}