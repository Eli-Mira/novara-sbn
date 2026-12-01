import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, or } from "drizzle-orm";
import { ArrowRight, HeartHandshake, Plus } from "lucide-react";
import { db } from "@/db";
import { supportCase, user } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { Badge, Card, Empty } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { formatRelative } from "@/lib/utils";

export const metadata: Metadata = { title: "Support" };

export default async function SupportPage() {
  const current = await requireOnboarded();
  const canSupport = current.capabilities.includes("support.access");
  const rows = await db.select({ supportCase, subject: user }).from(supportCase).innerJoin(user, eq(supportCase.subjectUserId, user.id)).where(or(eq(supportCase.subjectUserId, current.user.id), eq(supportCase.openedBy, current.user.id))).orderBy(desc(supportCase.createdAt));
  return (
    <div className="container-page max-w-4xl py-8 md:py-12">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow mb-2">A person, not a form</p><h1 className="text-3xl font-bold tracking-tight md:text-4xl">Support and review.</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#645a6d]">Ask about a score, a blocker, accessibility, or how the network works. No automatic penalty. A low score never removes access.</p></div><ButtonLink href="/support/new" variant="secondary"><Plus size={16} aria-hidden="true" /> Open a note</ButtonLink></div>
      <div className="mb-6 grid gap-3 sm:grid-cols-3"><Card className="p-4"><HeartHandshake size={18} className="mb-2 text-[#27603b]" aria-hidden="true" /><p className="text-sm font-bold">No auto-punishment</p><p className="mt-1 text-xs text-[#645a6d]">Scores inform support, never suspension.</p></Card><Card className="p-4"><p className="text-sm font-bold">30-day response target</p><p className="mt-1 text-xs text-[#645a6d]">Data and review requests are tracked with a due date.</p></Card><Card className="p-4"><p className="text-sm font-bold">Private by default</p><p className="mt-1 text-xs text-[#645a6d]">Only you and the support team see the note.</p></Card></div>
      {canSupport ? <p className="mb-3 text-xs text-[#645a6d]">You have support access. <Link href="/admin/support" className="font-semibold text-[#7c5c9e] underline">Open the support queue</Link>.</p> : null}
      {rows.length === 0 ? <Empty title="Nothing open" action={<ButtonLink href="/support/new" variant="outline" size="sm">Ask a question</ButtonLink>}>You do not need a problem to ask for help. A note can be a question about the rubric or a blocker.</Empty> : (
        <div className="space-y-3">{rows.map(({ supportCase: item, subject }) => <Link key={item.id} href={"/support/" + item.id} className="block rounded-xl border border-[#e2d5e2] bg-[#fffaf5]/70 p-4 hover:bg-[#f7f0f7]"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{item.summary}</p><p className="mt-1 text-xs text-[#645a6d]">{subject.name} · opened {formatRelative(item.createdAt)}</p></div><div className="flex items-center gap-2"><Badge tone={item.status === "resolved" ? "good" : item.status === "open" ? "warn" : "info"}>{item.status.replaceAll("_", " ")}</Badge><ArrowRight size={14} className="text-[#7c5c9e]" aria-hidden="true" /></div></div></Link>)}</div>
      )}
    </div>
  );
}
