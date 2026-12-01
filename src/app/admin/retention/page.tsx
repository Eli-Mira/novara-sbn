import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Clock, Database, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { dataRequest, retentionAction, user } from "@/db/schema";
import { requireCapability } from "@/lib/session";
import { Badge, Card, Empty } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import { scheduleRetentionReview, updateDataRequest } from "../actions";

export const metadata: Metadata = { title: "Retention" };

export default async function RetentionPage() {
  await requireCapability("retention.manage");
  const requests = await db.select({ request: dataRequest, person: user }).from(dataRequest).innerJoin(user, eq(dataRequest.userId, user.id)).orderBy(desc(dataRequest.requestedAt)).limit(50);
  const actions = await db.select({ action: retentionAction, person: user }).from(retentionAction).innerJoin(user, eq(retentionAction.userId, user.id)).orderBy(desc(retentionAction.scheduledFor)).limit(30);
  const open = requests.filter((row) => ["queued", "running"].includes(row.request.status));
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#cfe3d6] bg-[#f2f8f3] p-4"><p className="flex items-center gap-2 text-sm font-bold text-[#27603b]"><ShieldCheck size={16} aria-hidden="true" />Retention is a promise, not a purge</p><p className="mt-1 text-xs leading-relaxed text-[#4c6153]">24 months of inactivity triggers a warning, then a human review. There is no automatic deletion from a score, and no punitive retention action. Every change below is audited.</p></div>
      <Card>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2"><div><p className="eyebrow mb-1">Privacy queue</p><h2 className="text-xl font-bold">Data requests</h2></div><Badge tone={open.length ? "warn" : "default"}>{open.length} open</Badge></div>
        {requests.length === 0 ? <Empty title="No requests">Students can request an export or deletion from settings.</Empty> : <ul className="space-y-3">{requests.map(({ request, person }) => <li key={request.id} className="rounded-xl border border-[#e2d5e2] p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold">{person.name} · {request.kind}</p><p className="text-[11px] text-[#645a6d]">{person.email} · due {formatDate(request.dueAt)} · requested {formatDate(request.requestedAt)}</p></div><Badge tone={request.status === "completed" ? "good" : request.status === "cancelled" ? "default" : "warn"}>{request.status}</Badge></div>{["queued", "running"].includes(request.status) && request.kind === "export" ? <form action={updateDataRequest.bind(null, request.id)} className="mt-3 grid gap-2 sm:grid-cols-[160px_1fr_auto]"><select name="status" className="h-9 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-xs" aria-label="Request status"><option value="running">Mark running</option><option value="completed">Mark export delivered</option></select><Input name="note" required minLength={10} placeholder="What was checked?" aria-label="Review note" /><Button type="submit" size="sm" variant="outline">Save</Button></form> : null}{["queued", "running"].includes(request.status) && request.kind === "delete" ? <form action={updateDataRequest.bind(null, request.id)} className="mt-3 grid gap-2 sm:grid-cols-[180px_1fr_auto]"><select name="status" className="h-9 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-xs" aria-label="Deletion status"><option value="running">Mark under review</option><option value="ready_for_operator">Ready for operator runbook</option></select><Input name="note" required minLength={10} placeholder="Identity and cooling-off checks" aria-label="Deletion review note" /><Button type="submit" size="sm" variant="outline">Save</Button></form> : null}</li>)}</ul>}</Card>

      <Card>
        <div className="mb-3"><p className="eyebrow mb-1">Inactivity</p><h2 className="text-xl font-bold">Scheduled reviews</h2><p className="text-xs text-[#645a6d]">A review schedules a warning 30 days out. It does not delete anything.</p></div>
        {actions.length === 0 ? <p className="text-sm text-[#645a6d]">No retention reviews scheduled.</p> : <ul className="space-y-2">{actions.map(({ action, person }) => <li key={action.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[#e2d5e2] p-3"><div><p className="text-sm font-semibold">{person.name}</p><p className="text-[11px] text-[#645a6d]">{action.kind} · {formatDate(action.scheduledFor)} · {action.notes ?? "no note"}</p></div><Badge tone={action.status === "executed" ? "good" : "default"}>{action.status}</Badge></li>)}</ul>}
      </Card>

      <Card>
        <p className="eyebrow mb-1">Manual review</p><h2 className="text-xl font-bold">Schedule a warning</h2>
        <p className="mt-1 text-xs leading-relaxed text-[#645a6d]">Use only after checking real activity. The person receives a notification and a 30-day window before any human-run deletion review.</p>
        <form action={scheduleRetentionReview} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Input name="userId" required placeholder="User id" aria-label="User id" />
          <Input name="note" required minLength={10} placeholder="Why this person?" aria-label="Retention note" />
          <Button type="submit" size="sm" variant="outline"><Clock size={14} aria-hidden="true" />Schedule warning</Button>
        </form>
        <p className="mt-2 flex items-center gap-1 text-[11px] text-[#645a6d]"><Database size={12} aria-hidden="true" />Account deletion is executed with the reviewed tooling: npm run account:delete -- --email=... --confirm. The request is never closed by a status button alone.</p>
      </Card>
      <p className="text-xs text-[#645a6d]"><Link href="/admin/audit" className="underline">Inspect the audit chain</Link> after any retention change.</p>
    </div>
  );
}