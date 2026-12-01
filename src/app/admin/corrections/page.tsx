import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { build, scoreAdjustment, scoreAppeal, scoreEvent, user } from "@/db/schema";
import { alias } from "drizzle-orm/pg-core";
import { requireCapability } from "@/lib/session";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { formatRelative } from "@/lib/utils";
import { approveScoreCorrection, correctScore, rejectScoreCorrection } from "../actions";

export default async function AdminCorrectionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireCapability("score.correct");
  const flags = await searchParams;
  const appeals = await db.select({ appeal: scoreAppeal, event: scoreEvent, build, student: user }).from(scoreAppeal).innerJoin(scoreEvent, eq(scoreAppeal.scoreEventId, scoreEvent.id)).innerJoin(build, eq(scoreEvent.buildId, build.id)).innerJoin(user, eq(scoreAppeal.userId, user.id)).where(inArray(scoreAppeal.status, ["open", "under_review"])).orderBy(desc(scoreAppeal.createdAt));
  const requester = alias(user, "requester");
  const pending = await db.select({ adjustment: scoreAdjustment, event: scoreEvent, build, requester }).from(scoreAdjustment).innerJoin(scoreEvent, eq(scoreAdjustment.scoreEventId, scoreEvent.id)).innerJoin(build, eq(scoreEvent.buildId, build.id)).innerJoin(requester, eq(scoreAdjustment.requestedBy, requester.id)).where(eq(scoreAdjustment.status, "pending")).orderBy(desc(scoreAdjustment.createdAt));
  return (
    <div className="space-y-5">
      {flags.corrected ? <div role="status" className="rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">Correction appended and audited. The original event is intact.</div> : null}
      {flags.pending ? <div role="status" className="rounded-xl border border-[#efd6b4] bg-[#fff4e3] p-3 text-sm text-[#8a5a2b]">Request recorded. A different reviewer with approval capability must decide it before the score changes.</div> : null}
      {flags.approved ? <div role="status" className="rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">Correction approved by a second reviewer and appended. The original event is intact.</div> : null}
      {flags.rejected ? <div role="status" className="rounded-xl border border-[#e2d5e2] bg-[#f8f5f1] p-3 text-sm text-[#4c4154]">Correction request returned to the reviewer. The score did not change.</div> : null}
      <p className="text-sm leading-relaxed text-[#645a6d]">Corrections preserve the original score and append a new event. A reviewer may apply ±10 points; anything larger waits for a different person with approval capability. Reviewers cannot correct their own build, and stale requests are refused.</p>
      {pending.length > 0 ? <section aria-labelledby="pending-corrections" className="space-y-3"><div><p className="eyebrow mb-1">Second approver</p><h2 id="pending-corrections" className="text-lg font-bold">Waiting for a decision</h2></div>{pending.map(({ adjustment, event, build: item, requester: person }) => <Card key={adjustment.id} className="border-[#efd6b4] bg-[#fffaf0]"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{item.title}</p><p className="mt-1 text-xs text-[#645a6d]">Requested by {person.name} · {adjustment.deltaPoints > 0 ? "+" : ""}{adjustment.deltaPoints} points · event {event.totalPoints}</p></div><Badge tone="warn">pending</Badge></div><p className="mt-3 whitespace-pre-line rounded-lg bg-[#fffaf5] p-3 text-sm leading-relaxed text-[#4c4154]">{adjustment.reason}</p><div className="mt-3 flex flex-wrap items-end gap-2"><form action={approveScoreCorrection.bind(null, adjustment.id)}><Button type="submit" size="sm">Approve correction</Button></form><form action={rejectScoreCorrection.bind(null, adjustment.id)} className="flex flex-wrap items-end gap-2"><Input name="note" required minLength={20} maxLength={1000} placeholder="Why return it?" aria-label="Rejection note" /><Button type="submit" size="sm" variant="outline">Return</Button></form></div><p className="mt-2 text-xs text-[#645a6d]">You must not be the requester or the build owner.</p></Card>)}</section> : null}
      {appeals.length === 0 ? <Card><p className="text-sm font-semibold">No open reviews.</p><p className="mt-1 text-xs text-[#645a6d]">When a builder asks for a human review, it appears here. Nothing changes automatically.</p></Card> : appeals.map(({ appeal, event, build: item, student }) => (
        <Card key={appeal.id} className="border-[#d9cdf2]">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="eyebrow mb-1">Review request · {formatRelative(appeal.createdAt)}</p><h2 className="text-lg font-bold">{item.title}</h2><p className="text-xs text-[#645a6d]">{student.name} · current score {event.totalPoints} · event {event.status}</p></div><Badge tone="warn">{appeal.status.replaceAll("_", " ")}</Badge></div>
          <p className="mt-3 whitespace-pre-line rounded-lg bg-[#f8f5f1] p-3 text-sm leading-relaxed text-[#4c4154]">{appeal.statement}</p>
          <div className="mt-3 text-xs font-semibold text-[#7c5c9e]"><Link href={"/builds/" + item.id} className="underline">Read build and evidence</Link></div>
          <form action={correctScore.bind(null, event.id)} className="mt-4 grid gap-3 border-t border-[#e2d5e2] pt-4 sm:grid-cols-[120px_1fr]">
            <input type="hidden" name="appealId" value={appeal.id} />
            <Field label="Delta" htmlFor={"delta-" + appeal.id} hint="±10 applies now; larger waits for a second approver"><Input id={"delta-" + appeal.id} name="delta" type="number" min={-100} max={100} required defaultValue={0} /></Field>
            <Field label="Reason for the correction" htmlFor={"reason-" + appeal.id} hint="Specific, evidence-based, no private data"><Textarea id={"reason-" + appeal.id} name="reason" required minLength={40} maxLength={2000} rows={3} /></Field>
            <div className="flex items-end"><Button type="submit" size="sm">Append correction</Button></div>
          </form>
        </Card>
      ))}
    </div>
  );
}