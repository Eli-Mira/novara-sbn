import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { build, project } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { getActiveRubric } from "@/lib/scoring-service";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { createPortfolio } from "../actions";

export const metadata: Metadata = { title: "Make a portfolio" };

export default async function NewPortfolioPage({ searchParams }: { searchParams: Promise<{ build?: string; error?: string }> }) {
  const current = await requireOnboarded();
  const { build: buildId, error } = await searchParams;
  const builds = await db.select({ build, project }).from(build).innerJoin(project, eq(build.projectId, project.id)).where(eq(build.submittedBy, current.user.id)).orderBy(desc(build.createdAt));
  if (builds.length === 0) return <div className="container-page max-w-2xl py-12"><h1 className="text-2xl font-bold">Share a build first</h1><p className="mt-2 text-sm text-[#645a6d]">A portfolio is built from a submitted build so the evidence stays connected.</p><Link href="/builds/new" className="mt-4 inline-block text-sm font-semibold text-[#7c5c9e] underline">Share a build</Link></div>;
  const selected = buildId ? builds.find((row) => row.build.id === buildId) : builds[0];
  if (!selected) notFound();
  const rubric = await getActiveRubric();
  return (
    <div className="container-page max-w-3xl py-8 md:py-10">
      <Link href="/portfolio" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to portfolios</Link>
      <div className="mb-6"><p className="eyebrow mb-2">Opt-in portfolio</p><h1 className="text-3xl font-bold tracking-tight md:text-4xl">Tell the story only you can tell.</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#645a6d]">Your score is private. A portfolio shows the work, your contribution, and the criteria you choose to explain. It is private by default. You choose if and when to share it, and you can revoke it.</p></div>
      {error ? <div role="alert" className="mb-4 rounded-xl border border-[#efbaba] bg-[#ffe9e9] p-3 text-sm text-[#7c2727]">Check the fields and try again.</div> : null}
      <form action={createPortfolio} className="space-y-5">
        <input type="hidden" name="buildId" value={selected.build.id} />
        <div className="card space-y-4 p-5 md:p-6">
          <Field label="Build" htmlFor="buildDisplay"><Input id="buildDisplay" value={selected.build.title} readOnly disabled /></Field>
          <Field label="Portfolio title" htmlFor="title" hint="The story, not just the product"><Input id="title" name="title" required minLength={8} maxLength={140} defaultValue={selected.build.title} /></Field>
          <Field label="Short summary" htmlFor="summary" hint="30–400 characters"><Textarea id="summary" name="summary" required minLength={30} maxLength={400} defaultValue={selected.build.summary} /></Field>
          <Field label="Your story" htmlFor="story" hint="What you did, what changed your mind, what you would do next"><Textarea id="story" name="story" required minLength={80} maxLength={3000} rows={7} placeholder="I led the research and frontend. The hardest part was deciding what not to show..." /></Field>
        </div>
        <div className="card p-5 md:p-6">
          <fieldset><legend className="text-sm font-semibold">Criteria to explain</legend><p className="mb-3 mt-1 text-xs text-[#645a6d]">Choose up to six. Only the selected criteria and their evidence notes appear. The total score is never shown.</p><div className="grid gap-2 sm:grid-cols-2">{rubric.criteria.map((criterion) => <label key={criterion.code} className="flex items-start gap-2 rounded-lg border border-[#e2d5e2] p-2.5 text-xs"><input type="checkbox" name="criteria" value={criterion.code} defaultChecked={["problem_usefulness", "accessibility_inclusion", "collaboration_contribution"].includes(criterion.code)} className="mt-0.5 accent-[#2e2535]" /><span><strong>{criterion.title}</strong><span className="block text-[#645a6d]">{criterion.maxPoints} points</span></span></label>)}</div></fieldset>
        </div>
        <div className="card p-5 md:p-6">
          <Field label="Visibility" htmlFor="visibility"><select id="visibility" name="visibility" defaultValue="private" className="h-11 w-full rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-3 text-sm"><option value="private">Private — only me</option><option value="unlisted">Unlisted — only people with the link</option><option value="public">Public — listed on the portfolio page</option></select></Field>
          <p className="mt-2 text-xs leading-relaxed text-[#645a6d]">You can change this later. Revoking takes it offline without deleting the record immediately.</p>
        </div>
        <Button type="submit">Create portfolio</Button>
      </form>
    </div>
  );
}