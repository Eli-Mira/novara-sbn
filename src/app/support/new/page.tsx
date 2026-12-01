import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { build, scoreEvent } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { createSupportCase } from "../actions";

export const metadata: Metadata = { title: "Open a support note" };

export default async function NewSupportPage({ searchParams }: { searchParams: Promise<{ build?: string; error?: string }> }) {
  const current = await requireOnboarded();
  const { build: buildId, error } = await searchParams;
  let scoreId: string | null = null;
  let selectedBuild = null;
  if (buildId) {
    const rows = await db.select({ build, score: scoreEvent }).from(build).leftJoin(scoreEvent, eq(scoreEvent.buildId, build.id)).where(eq(build.id, buildId)).orderBy(desc(scoreEvent.createdAt)).limit(1);
    if (rows[0] && rows[0].build.submittedBy === current.user.id) { scoreId = rows[0].score?.id ?? null; selectedBuild = rows[0].build; }
  }
  return (
    <div className="container-page max-w-2xl py-8 md:py-10">
      <Link href="/support" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to support</Link>
      <div className="mb-6"><p className="eyebrow mb-2">Open a note</p><h1 className="text-3xl font-bold tracking-tight">What do you need?</h1><p className="mt-2 text-sm leading-relaxed text-[#645a6d]">A person reads every note. Nothing is changed automatically, and a score cannot be used against you.</p></div>
      {error ? <div role="alert" className="mb-4 rounded-xl border border-[#efbaba] bg-[#ffe9e9] p-3 text-sm text-[#7c2727]">Add a little more detail and try again.</div> : null}
      <form action={createSupportCase} className="card space-y-4 p-5 md:p-6">
        {selectedBuild ? <><input type="hidden" name="buildId" value={selectedBuild.id} />{scoreId ? <input type="hidden" name="scoreEventId" value={scoreId} /> : null}<div className="rounded-lg bg-[#f2e9f7] p-3 text-xs text-[#645a6d]">About <strong>{selectedBuild.title}</strong>. The reviewer can see this build and its score if the case is open.</div></> : null}
        <Field label="Kind of note" htmlFor="kind"><select id="kind" name="kind" className="h-11 w-full rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-3 text-sm" defaultValue="score_question"><option value="score_question">A score question</option><option value="appeal">A formal review</option><option value="accessibility">Accessibility</option><option value="safety">Safety or harm</option><option value="account">Account or data</option><option value="other">Something else</option></select></Field>
        <Field label="What happened?" htmlFor="summary" hint="40–2000 characters. Be specific; no need to write a polished essay."><Textarea id="summary" name="summary" required minLength={40} maxLength={2000} rows={6} placeholder="I think the collaboration criterion missed Tarek's security review because it happened in a call..." /></Field>
        <Button type="submit">Send to support</Button>
        <p className="text-xs leading-relaxed text-[#645a6d]">If this is urgent or involves immediate harm, contact local emergency services. This pilot does not provide crisis response.</p>
      </form>
    </div>
  );
}
