import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, Search, Users } from "lucide-react";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { membership, project, projectIdea, studio, user } from "@/db/schema";
import { getSession } from "@/lib/session";
import { Badge, Card, Empty } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import { applyToIdea } from "./actions";

export const metadata: Metadata = { title: "Discover" };

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; applied?: string; error?: string }> }) {
  const current = await getSession();
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const category = params.category?.trim() ?? "";

  const ideas = await db.select({ idea: projectIdea, creator: user }).from(projectIdea).innerJoin(user, eq(projectIdea.createdBy, user.id)).where(and(eq(projectIdea.visibility, "public"), category ? eq(projectIdea.category, category) : sql`true`, q ? sql`(${projectIdea.title} ilike ${"%" + q + "%"} or ${projectIdea.summary} ilike ${"%" + q + "%"})` : sql`true`)).orderBy(desc(projectIdea.createdAt)).limit(20);
  const studios = await db.select({ studio, memberCount: sql<number>`count(${membership.id})` }).from(studio).leftJoin(membership, eq(membership.studioId, studio.id)).groupBy(studio.id).orderBy(studio.name);
  const projects = await db.select({ project, studio }).from(project).innerJoin(studio, eq(project.studioId, studio.id)).where(eq(project.status, "active")).orderBy(desc(project.createdAt)).limit(6);

  return (
    <div className="container-page max-w-6xl py-8 md:py-12">
      <div className="mb-8 max-w-2xl">
        <p className="eyebrow mb-2">Look around</p>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Small rooms with a point of view.</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#645a6d]">Browse studios and open ideas. Apply to one at a time; a person reads every note.</p>
      </div>

      {params.applied ? <div role="status" className="mb-5 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-4 text-sm text-[#27603b]"><strong>Your note is with the studio.</strong> No automatic acceptance. You will hear from a person.</div> : null}
      {params.error ? <div role="alert" className="mb-5 rounded-xl border border-[#efbaba] bg-[#ffe9e9] p-4 text-sm text-[#7c2727]">{params.error === "already" ? "You already have an application for that idea." : params.error === "message" ? "Write at least 60 characters so the studio can understand your interest." : "That idea is not open right now."}</div> : null}

      <form className="mb-8 flex flex-col gap-2 sm:flex-row" action="/discover" method="get" role="search">
        <div className="relative flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#645a6d]" aria-hidden="true" /><Input name="q" defaultValue={q} placeholder="Search ideas, skills, or a problem" className="pl-9" aria-label="Search ideas" /></div>
        <select name="category" defaultValue={category} className="h-11 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-3 text-sm" aria-label="Category"><option value="">All categories</option>{["education", "health", "civic", "climate", "creative"].map((item) => <option key={item} value={item}>{item}</option>)}</select>
        <Button type="submit" variant="outline">Filter</Button>
      </form>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
        <section aria-labelledby="ideas-heading">
          <div className="mb-3 flex items-end justify-between"><div><p className="eyebrow mb-1">Open ideas</p><h2 id="ideas-heading" className="text-xl font-bold">Find a first release</h2></div><span className="text-xs text-[#645a6d]">{ideas.length} shown</span></div>
          <div className="space-y-3">
            {ideas.length === 0 ? <Empty title="No open ideas match that search">Try a broader word, or browse a studio and ask what they are stuck on.</Empty> : ideas.map(({ idea, creator }) => (
              <Card key={idea.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-xl"><div className="mb-2 flex flex-wrap gap-1.5"><Badge tone="info">{idea.category}</Badge><Badge>{idea.status.replace("_", " ")}</Badge></div><h3 className="text-lg font-bold">{idea.title}</h3><p className="mt-1 text-sm leading-relaxed text-[#645a6d]">{idea.summary}</p></div>
                  <Link href={"/ideas/" + idea.slug} className="text-sm font-semibold text-[#7c5c9e] underline underline-offset-4">Read the brief</Link>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#e2d5e2] pt-3">
                  <div className="flex flex-wrap gap-1.5">{idea.skills.map((skill) => <span key={skill} className="pill">{skill}</span>)}</div>
                  <span className="text-xs text-[#645a6d]">Started by {creator.name} · {formatDate(idea.createdAt)}</span>
                </div>
                {current ? <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-[#7c5c9e]">Apply with a short note</summary>
                  <form action={applyToIdea.bind(null, idea.id)} className="mt-3 space-y-2">
                    <label htmlFor={"message-" + idea.id} className="text-xs font-semibold">What would you like to work on, and what can you bring?</label>
                    <Textarea id={"message-" + idea.id} name="message" required minLength={60} maxLength={800} placeholder="I can help with... I have experience in... I would like to learn..." />
                    <Button type="submit" size="sm">Send note</Button>
                  </form>
                </details> : <Link href="/login?next=/discover" className="mt-3 inline-flex text-sm font-semibold text-[#7c5c9e] underline underline-offset-4">Sign in to apply</Link>}
              </Card>
            ))}
          </div>
        </section>

        <aside className="space-y-6">
          <section aria-labelledby="studios-heading">
            <div className="mb-3"><p className="eyebrow mb-1">Studios</p><h2 id="studios-heading" className="text-xl font-bold">Where people gather</h2></div>
            <div className="space-y-2">
              {studios.map(({ studio, memberCount }) => (
                <Link key={studio.id} href={"/studios/" + studio.slug} className="block rounded-xl border border-[#e2d5e2] bg-[#fffaf5]/70 p-4 hover:bg-[#f7f0f7]">
                  <div className="flex items-center justify-between gap-2"><p className="font-semibold">{studio.name}</p><span className="inline-flex items-center gap-1 text-xs text-[#645a6d]"><Users size={12} aria-hidden="true" />{memberCount}</span></div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#645a6d]">{studio.description}</p>
                </Link>
              ))}
            </div>
          </section>
          <section aria-labelledby="projects-heading">
            <div className="mb-3"><p className="eyebrow mb-1">In progress</p><h2 id="projects-heading" className="text-xl font-bold">See the work</h2></div>
            <div className="space-y-2">
              {projects.map(({ project, studio }) => (
                <div key={project.id} className="rounded-xl border border-[#e2d5e2] p-4"><p className="text-sm font-semibold">{project.title}</p><p className="mt-0.5 text-xs text-[#645a6d]">{studio.name} · {project.category}</p><p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#645a6d]">{project.summary}</p></div>
              ))}
            </div>
          </section>
          <Card className="border-[#d9cdf2] bg-[#f2e9f7]">
            <Compass size={18} className="mb-2 text-[#7c5c9e]" aria-hidden="true" /><p className="text-sm font-bold">Nothing fits yet?</p><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">That is allowed. You can start a studio with one friend instead of forcing a match.</p>
            <Link href="/support" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#7c5c9e]">Ask for help <ArrowRight size={13} aria-hidden="true" /></Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}