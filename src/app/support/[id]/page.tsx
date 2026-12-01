import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { scoreEvent, supportCase, supportUpdate, user } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { Avatar, Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { formatRelative } from "@/lib/utils";
import { addSupportUpdate, setSupportStatus } from "../actions";
import { recordPrivateEvidenceView } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Support note" };

export default async function SupportCasePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ opened?: string }> }) {
  const current = await requireOnboarded();
  const { id } = await params;
  const { opened } = await searchParams;
  const rows = await db.select({ supportCase, subject: user }).from(supportCase).innerJoin(user, eq(supportCase.subjectUserId, user.id)).where(eq(supportCase.id, id)).limit(1);
  const item = rows[0];
  if (!item) notFound();
  const canSupport = current.capabilities.includes("support.access");
  const allowed = item.supportCase.subjectUserId === current.user.id || item.supportCase.openedBy === current.user.id || canSupport;
  if (!allowed) notFound();
  const updates = await db.select({ update: supportUpdate, author: user }).from(supportUpdate).innerJoin(user, eq(supportUpdate.authorId, user.id)).where(canSupport ? eq(supportUpdate.caseId, id) : and(eq(supportUpdate.caseId, id), eq(supportUpdate.internal, false))).orderBy(asc(supportUpdate.createdAt));
  const linkedBuild = item.supportCase.scoreEventId ? (await db.select({ buildId: scoreEvent.buildId }).from(scoreEvent).where(eq(scoreEvent.id, item.supportCase.scoreEventId)).limit(1))[0] : undefined;
  return (
    <div className="container-page max-w-3xl py-8 md:py-10">
      <Link href="/support" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to support</Link>
      {opened ? <div role="status" className="mb-4 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">Note opened. A person will read it. Nothing changed automatically.</div> : null}
      <div className="mb-5"><div className="mb-2 flex flex-wrap gap-2"><Badge tone={item.supportCase.status === "resolved" ? "good" : "warn"}>{item.supportCase.status.replaceAll("_", " ")}</Badge><Badge tone="info">{item.supportCase.kind.replaceAll("_", " ")}</Badge></div><h1 className="text-2xl font-bold tracking-tight md:text-3xl">{item.supportCase.summary}</h1><p className="mt-2 text-xs text-[#645a6d]">Opened by {item.subject.name} · {formatRelative(item.supportCase.createdAt)} · scope: {item.supportCase.accessScope ?? "account"}</p></div>
      <Card className="mb-5">
        <div className="space-y-4">{updates.map(({ update, author }) => <div key={update.id} className="flex gap-3"><Avatar name={author.name} size={30} /><div className="min-w-0"><p className="text-xs font-semibold">{author.name} <span className="font-normal text-[#645a6d]">· {formatRelative(update.createdAt)}</span>{update.internal ? <span className="ml-2 pill">internal</span> : null}</p><p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#4c4154]">{update.body}</p></div></div>)}</div>
        <form action={addSupportUpdate.bind(null, id)} className="mt-5 space-y-2 border-t border-[#e2d5e2] pt-4">
          <Textarea name="body" required placeholder="Add context or reply" aria-label="Support update" />
          {canSupport ? <label className="flex items-center gap-2 text-xs text-[#645a6d]"><input type="checkbox" name="internal" className="accent-[#2e2535]" />Internal note (student cannot see)</label> : null}
          <Button type="submit" size="sm">Post update</Button>
        </form>
      </Card>
      {canSupport ? <Card className="mb-5"><p className="eyebrow mb-2">Support controls</p><div className="flex flex-wrap items-end gap-2"><form action={setSupportStatus.bind(null, id)} className="flex items-end gap-2"><label htmlFor="status" className="sr-only">Status</label><select id="status" name="status" defaultValue={item.supportCase.status} className="h-10 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-sm"><option value="open">Open</option><option value="waiting_on_student">Waiting on student</option><option value="waiting_on_team">Waiting on team</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><Button type="submit" size="sm" variant="outline">Update status</Button></form>{linkedBuild ? <form action={recordPrivateEvidenceView.bind(null, id, linkedBuild.buildId)}><Button type="submit" size="sm" variant="secondary">View linked build (audited)</Button></form> : null}</div><p className="mt-2 text-xs text-[#645a6d]">Private evidence requires an open case. The view writes a private_evidence.viewed audit event.</p></Card> : null}
      <Card className="border-[#cfe3d6] bg-[#f2f8f3]"><ShieldCheck size={18} className="mb-2 text-[#27603b]" aria-hidden="true" /><p className="text-sm font-bold">What happens next</p><p className="mt-1 text-sm leading-relaxed text-[#4c6153]">A support person reads the note, may ask for evidence, and can request an audited correction. There is no automatic suspension or removal. You can export your data or delete your account from settings.</p><p className="mt-2 inline-flex items-center gap-1 text-xs text-[#4c6153]"><Lock size={12} aria-hidden="true" />Only you and support can see this case.</p></Card>
    </div>
  );
}
