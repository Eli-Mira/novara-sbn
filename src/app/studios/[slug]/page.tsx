import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";
import { ArrowLeft, ArrowRight, Lock, Users } from "lucide-react";
import { db } from "@/db";
import { membership, project, projectMember, studio, user } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { Avatar, Badge, Card, Empty } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { approveMembership, declineMembership, joinStudio } from "../actions";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const rows = await db.select().from(studio).where(eq(studio.slug, slug)).limit(1);
  return { title: rows[0]?.name ?? "Studio" };
}

export default async function StudioPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ requested?: string; approved?: string; declined?: string; joined?: string }> }) {
  const current = await requireOnboarded();
  const { slug } = await params;
  const flags = await searchParams;
  const rows = await db.select().from(studio).where(eq(studio.slug, slug)).limit(1);
  const room = rows[0];
  if (!room) notFound();
  const members = await db.select({ user, role: membership.role, joinedAt: membership.joinedAt }).from(membership).innerJoin(user, eq(membership.userId, user.id)).where(and(eq(membership.studioId, room.id), eq(membership.status, "active")));
  const isMember = members.some((row) => row.user.id === current.user.id);
  const isOwner = room.createdBy === current.user.id;
  const pending = isOwner ? await db.select({ user, requestedAt: membership.joinedAt }).from(membership).innerJoin(user, eq(membership.userId, user.id)).where(and(eq(membership.studioId, room.id), eq(membership.status, "pending"))) : [];
  const ownRequest = await db.select({ status: membership.status }).from(membership).where(and(eq(membership.studioId, room.id), eq(membership.userId, current.user.id))).limit(1);
  const projects = await db.select().from(project).where(eq(project.studioId, room.id)).orderBy(desc(project.createdAt));
  const myProjects = isMember && projects.length > 0
    ? await db.select({ projectId: projectMember.projectId }).from(projectMember).where(and(eq(projectMember.userId, current.user.id), inArray(projectMember.projectId, projects.map((item) => item.id))))
    : [];
  const mine = new Set(myProjects.map((row) => row.projectId));
  const visibleProjects = isMember ? projects.filter((item) => item.status === "active" || isOwner || mine.has(item.id)) : projects.filter((item) => item.status === "active");

  return (
    <div className="container-page max-w-5xl py-8 md:py-12">
      <Link href="/discover" className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to discover</Link>
      {flags.joined ? <div role="status" className="mb-4 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">You joined {room.name}. Say hello in a check-in when you are ready.</div> : null}
      {flags.requested ? <div role="status" className="mb-4 rounded-xl border border-[#efd6b4] bg-[#fff4e3] p-3 text-sm text-[#8a5a2b]">Request sent. The studio owner decides who joins; nothing is shared until they approve.</div> : null}
      {flags.approved ? <div role="status" className="mb-4 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">Member approved.</div> : null}
      {flags.declined ? <div role="status" className="mb-4 rounded-xl border border-[#e2d5e2] bg-[#f8f5f1] p-3 text-sm text-[#4c4154]">Request declined.</div> : null}
      <div className="card relative overflow-hidden p-6 md:p-8">
        <div className="relative z-10 max-w-2xl">
          <p className="eyebrow mb-2">Studio</p>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{room.name}</h1>
          <p className="mt-3 text-sm leading-relaxed text-[#645a6d]">{room.description}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#645a6d]"><Users size={14} aria-hidden="true" />{members.length} members</span><Badge>{visibleProjects.length} projects</Badge></div>
          {!isMember ? (ownRequest[0]?.status === "pending" ? <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#8a5a2b]" role="status">Request pending with the studio owner.</p> : <form action={joinStudio.bind(null, room.id)} className="mt-5"><Button type="submit">Request to join</Button><p className="mt-2 text-xs text-[#645a6d]">The studio owner approves requests. Nothing is shared until they do.</p></form>) : <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#27603b]"><Lock size={13} aria-hidden="true" />You are a member. Project details are visible to the team.</p>}
        </div>
        <div aria-hidden="true" className="absolute -right-16 -top-20 h-56 w-56 rounded-full border border-[#cbbccb]/40" />
        <div aria-hidden="true" className="absolute -bottom-24 right-24 h-48 w-48 rounded-full border border-[#cbbccb]/30" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_.6fr]">
        <section aria-labelledby="projects-heading">
          <div className="mb-3"><p className="eyebrow mb-1">Work in progress</p><h2 id="projects-heading" className="text-xl font-bold">Projects</h2></div>
          {visibleProjects.length === 0 ? <Empty title="Nothing public yet">This studio is still shaping its first project. Join and ask what they are stuck on.</Empty> : (
            <div className="space-y-3">
              {visibleProjects.map((item) => (
                <Card key={item.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><h3 className="font-bold">{item.title}</h3><p className="mt-1 max-w-xl text-sm leading-relaxed text-[#645a6d]">{item.summary}</p></div>
                    {isMember ? <Link href={"/projects/" + item.id} className="inline-flex items-center gap-1 text-sm font-semibold text-[#7c5c9e]">Open <ArrowRight size={14} aria-hidden="true" /></Link> : <Badge tone="info">{item.category}</Badge>}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
        <aside>
          {isOwner && pending.length > 0 ? <Card className="mb-4 border-[#d9cdf2]"><p className="eyebrow mb-1">Owner queue</p><h2 className="text-lg font-bold">Join requests</h2><ul className="mt-3 space-y-3">{pending.map(({ user: person }) => <li key={person.id} className="rounded-lg border border-[#e2d5e2] bg-[#fffaf5] p-3"><p className="text-sm font-semibold">{person.name}</p><p className="text-xs text-[#645a6d]">Student builder</p><div className="mt-2 flex gap-2"><form action={approveMembership.bind(null, room.id, person.id)}><Button type="submit" size="sm">Approve</Button></form><form action={declineMembership.bind(null, room.id, person.id)}><Button type="submit" size="sm" variant="outline">Decline</Button></form></div></li>)}</ul></Card> : null}
          <div className="mb-3"><p className="eyebrow mb-1">People</p><h2 className="text-xl font-bold">Who is here</h2></div>
          <Card>
            <ul className="space-y-3">
              {members.map(({ user, role }) => (
                <li key={user.id} className="flex items-center gap-3"><Avatar name={user.name} size={34} /><div className="min-w-0"><p className="truncate text-sm font-semibold">{user.name}</p><p className="text-xs capitalize text-[#645a6d]">{role}</p></div></li>
              ))}
            </ul>
          </Card>
          <Card className="mt-4 border-[#d9cdf2] bg-[#f2e9f7]"><p className="text-sm font-bold">How this room works</p><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">A weekly note, a small next step, and no public streak. Scores stay private to each builder unless they choose to share.</p></Card>
        </aside>
      </div>
    </div>
  );
}