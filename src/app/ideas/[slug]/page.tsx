import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { ArrowLeft, Check, Clock, Users, X } from "lucide-react";
import { db } from "@/db";
import { project, projectApplication, projectIdea, projectMember, user } from "@/db/schema";
import { getSession } from "@/lib/session";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { applyToIdea, decideApplication } from "@/app/discover/actions";
import { formatDate } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const rows = await db.select({ title: projectIdea.title, visibility: projectIdea.visibility }).from(projectIdea).where(eq(projectIdea.slug, slug)).limit(1);
  const row = rows[0];
  return { title: row?.visibility === "public" ? row.title : "Idea", robots: row?.visibility === "public" ? undefined : { index: false, follow: false } };
}

export default async function IdeaPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const current = await getSession();
  const { slug } = await params;
  const flags = await searchParams;
  const rows = await db.select({ idea: projectIdea, creator: user }).from(projectIdea).innerJoin(user, eq(projectIdea.createdBy, user.id)).where(eq(projectIdea.slug, slug)).limit(1);
  const row = rows[0];
  if (!row || row.idea.visibility !== "public") notFound();
  const { idea, creator } = row;
  const isOwner = current?.user.id === idea.createdBy;
  const applications = isOwner
    ? await db.select({ application: projectApplication, applicant: user }).from(projectApplication).innerJoin(user, eq(projectApplication.applicantId, user.id)).where(eq(projectApplication.ideaId, idea.id)).orderBy(desc(projectApplication.createdAt))
    : [];
  const mine = !current || isOwner ? null : (await db.select().from(projectApplication).where(and(eq(projectApplication.ideaId, idea.id), eq(projectApplication.applicantId, current.user.id))).limit(1))[0];
  const linkedProject = (await db.select().from(project).where(eq(project.ideaId, idea.id)).limit(1))[0];
  const linkedMembership = linkedProject && current ? (await db.select().from(projectMember).where(and(eq(projectMember.projectId, linkedProject.id), eq(projectMember.userId, current.user.id))).limit(1))[0] : null;
  const pending = applications.filter((item) => item.application.status === "pending");
  return (
    <div className="container-page max-w-4xl py-8 md:py-12">
      <Link href="/discover" className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to discover</Link>
      {flags.decided === "accepted" ? <div role="status" className="mb-4 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">Accepted. The project now has a new member and they have been notified.</div> : null}
      {flags.decided === "declined" ? <div role="status" className="mb-4 rounded-xl border border-[#e2d5e2] bg-[#f7f0f7] p-3 text-sm">Declined with a kind note. The applicant can keep browsing.</div> : null}
      {flags.error === "studio" ? <div role="alert" className="mb-4 rounded-xl border border-[#efbaba] bg-[#ffe9e9] p-3 text-sm text-[#7c2727]">Join a studio before accepting, so the new project has a home.</div> : null}
      {flags.error === "decided" ? <div role="alert" className="mb-4 rounded-xl border border-[#efbaba] bg-[#ffe9e9] p-3 text-sm text-[#7c2727]">That application was already decided.</div> : null}
      <div className="mb-2 flex flex-wrap gap-1.5"><Badge tone="info">{idea.category}</Badge><Badge>{idea.status.replace("_", " ")}</Badge></div>
      <h1 className="max-w-3xl text-3xl font-bold tracking-tight md:text-4xl">{idea.title}</h1>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-[#645a6d]">{idea.summary}</p>
      <div className="mt-8 grid gap-6 md:grid-cols-[1.3fr_.7fr]">
        <div className="space-y-5">
          <Card>
            <h2 className="text-lg font-bold">The brief</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#4c4154]">{idea.description}</p>
            <div className="mt-5 flex flex-wrap gap-1.5">{idea.skills.map((skill) => <span key={skill} className="pill">{skill}</span>)}</div>
            <p className="mt-5 text-xs text-[#645a6d]">Started by {creator.name} · {formatDate(idea.createdAt)}</p>
          </Card>
          {isOwner ? <Card className="border-[#d9cdf2]"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="eyebrow mb-1">Team formation</p><h2 className="text-lg font-bold">Applications</h2></div><Badge tone={pending.length ? "warn" : "default"}>{pending.length} pending</Badge></div>{applications.length === 0 ? <p className="mt-2 text-sm text-[#645a6d]">No notes yet. Share the brief with a studio you trust.</p> : <ul className="mt-4 space-y-3">{applications.map(({ application, applicant }) => <li key={application.id} className="rounded-lg border border-[#e2d5e2] bg-[#fffaf5] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{applicant.name}</p><Badge tone={application.status === "accepted" ? "good" : application.status === "declined" ? "default" : "warn"}>{application.status}</Badge></div><p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#645a6d]">{application.message}</p>{application.status === "pending" ? <div className="mt-3 flex flex-wrap gap-2"><form action={decideApplication.bind(null, application.id, "accepted")}><Button type="submit" size="sm"><Check size={13} aria-hidden="true" />Accept</Button></form><form action={decideApplication.bind(null, application.id, "declined")}><Button type="submit" size="sm" variant="outline"><X size={13} aria-hidden="true" />Decline</Button></form></div> : <p className="mt-2 text-[11px] text-[#645a6d]">Decided {application.decidedAt ? formatDate(application.decidedAt) : ""}</p>}</li>)}</ul>}</Card> : null}
        </div>
        <div className="space-y-4">
          <Card className="bg-[#f2e9f7]">
            <Users size={18} className="mb-2 text-[#7c5c9e]" aria-hidden="true" />
            <h2 className="font-bold">A person reads this</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#645a6d]">There is no auto-accept. Write what you can bring and what you want to learn.</p>
          </Card>
          {linkedProject ? <Card><p className="eyebrow mb-1">Project</p><h2 className="font-bold">{linkedProject.title}</h2><p className="mt-1 text-xs text-[#645a6d]">Formed from this idea.</p>{linkedMembership ? <Link href={"/projects/" + linkedProject.id} className="mt-3 inline-flex text-sm font-semibold text-[#7c5c9e] underline">Open the project</Link> : <p className="mt-3 text-xs text-[#645a6d]">You are not a member of this project.</p>}</Card> : null}
          {mine ? <Card><p className="eyebrow mb-1">Your note</p><div className="flex items-center gap-2"><Clock size={15} className="text-[#7c5c9e]" aria-hidden="true" /><p className="text-sm font-semibold">{mine.status === "pending" ? "Waiting for a person" : mine.status === "accepted" ? "Accepted" : "Not a fit this time"}</p></div><p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#645a6d]">{mine.message}</p></Card> : isOwner ? <Card><p className="eyebrow mb-1">Owner view</p><p className="text-sm text-[#645a6d]">You started this idea. Applications appear on the left, and you can accept or decline each one.</p></Card> : !current ? <Card><h2 className="font-bold">Want to apply?</h2><p className="mt-1 text-sm leading-relaxed text-[#645a6d]">Read the brief, then sign in to send one short note. A person reads every application.</p><Link href={"/login?next=/ideas/" + idea.slug} className="mt-3 inline-flex text-sm font-semibold text-[#7c5c9e] underline underline-offset-4">Sign in to apply</Link></Card> : <Card>
            <h2 className="font-bold">Apply</h2>
            <form action={applyToIdea.bind(null, idea.id)} className="mt-3 space-y-3">
              <label htmlFor="message" className="text-xs font-semibold">Your note (60–800 characters)</label>
              <Textarea id="message" name="message" required minLength={60} maxLength={800} placeholder="I would like to help with..." />
              <Button type="submit" className="w-full">Send to the studio</Button>
            </form>
          </Card>}
        </div>
      </div>
    </div>
  );
}