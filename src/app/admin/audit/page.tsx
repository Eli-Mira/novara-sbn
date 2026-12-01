import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditEvent, user } from "@/db/schema";
import { verifyAuditChain } from "@/lib/audit";
import { Badge, Card } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import { requireCapability } from "@/lib/session";

export default async function AdminAuditPage() {
  await requireCapability("user.manage");
  const [chain, events] = await Promise.all([verifyAuditChain(), db.select({ event: auditEvent, actor: user }).from(auditEvent).leftJoin(user, eq(auditEvent.actorId, user.id)).orderBy(desc(auditEvent.sequence)).limit(60)]);
  return (
    <div className="space-y-5">
      <Card><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow mb-1">Append-only</p><h2 className="text-xl font-bold">Hash-chained audit</h2><p className="mt-1 text-sm text-[#645a6d]">{chain.valid ? chain.checked + " events verified from genesis." : "Broken at sequence " + chain.brokenAt + "."}</p></div><Badge tone={chain.valid ? "good" : "danger"}>{chain.valid ? "valid" : "broken"}</Badge></div><p className="mt-2 text-xs text-[#645a6d]">Entries are never edited. Corrections append a new event and preserve the original. Sequence gaps or hash mismatches are visible.</p></Card>
      <div className="overflow-x-auto rounded-xl border border-[#e2d5e2] bg-[#fffaf5]/70" tabIndex={0} role="region" aria-label="Audit chain table"><table className="w-full min-w-[820px] border-collapse text-xs"><thead><tr className="border-b border-[#cbbccb] text-left"><th className="p-2">#</th><th className="p-2">When</th><th className="p-2">Actor</th><th className="p-2">Action</th><th className="p-2">Entity</th><th className="p-2">Reason</th><th className="p-2">Hash</th></tr></thead><tbody>{events.map(({ event, actor }) => <tr key={event.id} className="border-b border-[#e2d5e2] align-top"><td className="p-2 font-mono">{event.sequence}</td><td className="p-2 whitespace-nowrap">{formatDate(event.createdAt)}</td><td className="p-2">{actor?.name ?? "system"}</td><td className="p-2 font-semibold">{event.action}</td><td className="p-2">{event.entityType}<span className="block font-mono text-[10px] text-[#645a6d]">{event.entityId.slice(0, 8)}</span></td><td className="max-w-[220px] p-2 text-[#645a6d]">{event.reason ?? "—"}</td><td className="p-2 font-mono text-[10px]">{event.entryHash.slice(0, 10)}</td></tr>)}</tbody></table></div>
    </div>
  );
}