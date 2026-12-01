import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { project, projectMember } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { BuildForm } from "./build-form";

export const metadata: Metadata = { title: "Share a build" };

export default async function NewBuildPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const current = await requireOnboarded();
  const { project: projectId } = await searchParams;
  if (!projectId) {
    const memberships = await db.select({ project }).from(projectMember).innerJoin(project, eq(projectMember.projectId, project.id)).where(eq(projectMember.userId, current.user.id)).limit(1);
    if (!memberships[0]) redirect("/discover");
    return (
      <div className="container-page max-w-2xl py-12">
        <p className="eyebrow mb-2">Choose a project</p><h1 className="text-3xl font-bold">Which project is this build part of?</h1><p className="mt-2 text-sm text-[#645a6d]">A build belongs to one project so contribution and handoffs stay connected.</p>
        <div className="mt-5 space-y-2">{memberships.map(({ project: item }) => <Link key={item.id} href={"/builds/new?project=" + item.id} className="block rounded-xl border border-[#e2d5e2] bg-[#fffaf5] p-4 font-semibold hover:bg-[#f7f0f7]">{item.title}</Link>)}</div>
      </div>
    );
  }
  const rows = await db.select({ project }).from(projectMember).innerJoin(project, eq(projectMember.projectId, project.id)).where(and(eq(projectMember.userId, current.user.id), eq(projectMember.projectId, projectId))).limit(1);
  if (!rows[0]) notFound();
  return (
    <div className="container-page max-w-3xl py-8 md:py-10">
      <Link href={"/projects/" + projectId} className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to project</Link>
      <div className="mb-6"><p className="eyebrow mb-2">Build submission</p><h1 className="text-3xl font-bold tracking-tight md:text-4xl">Show the work, not the hustle.</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#645a6d]">You can submit something unfinished. The rubric rewards honest evidence and specific limitations more than polish.</p></div>
      <BuildForm projectId={projectId} projectTitle={rows[0].project.title} />
    </div>
  );
}
