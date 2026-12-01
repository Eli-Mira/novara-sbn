import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { build, rubricVersion, scoreAppeal, supportCase, user } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { verifyAuditChain } from "@/lib/audit";
import { Badge, Card } from "@/components/ui/card";

export default async function AdminOverviewPage() {
  const current = await requireOnboarded();
  const [[people], [builds], [appeals], [openCases], [rubric], chain] = await Promise.all([
    db.select({ value: count() }).from(user),
    db.select({ value: count() }).from(build),
    db.select({ value: count() }).from(scoreAppeal).where(eq(scoreAppeal.status, "open")),
    db.select({ value: count() }).from(supportCase).where(eq(supportCase.status, "open")),
    db.select().from(rubricVersion).where(eq(rubricVersion.status, "active")).limit(1),
    verifyAuditChain(),
  ]);
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Card className="p-4"><p className="text-3xl font-bold">{people.value}</p><p className="text-xs text-[#645a6d]">people</p></Card><Card className="p-4"><p className="text-3xl font-bold">{builds.value}</p><p className="text-xs text-[#645a6d]">builds</p></Card><Card className="p-4"><p className="text-3xl font-bold">{appeals.value}</p><p className="text-xs text-[#645a6d]">open reviews</p></Card><Card className="p-4"><p className="text-3xl font-bold">{openCases.value}</p><p className="text-xs text-[#645a6d]">open support cases</p></Card></div>
      <Card><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow mb-1">Integrity</p><h2 className="text-xl font-bold">Audit chain {chain.valid ? "verified" : "needs attention"}</h2><p className="mt-1 text-sm text-[#645a6d]">{chain.valid ? chain.checked + " events checked; head " + (chain.headHash?.slice(0, 12) ?? "") + "." : "Broken at sequence " + chain.brokenAt + ". Do not make corrections until this is investigated."}</p></div><Badge tone={chain.valid ? "good" : "danger"}>{chain.valid ? "valid" : "broken"}</Badge></div><Link href="/admin/audit" className="mt-3 inline-block text-xs font-semibold text-[#7c5c9e] underline">Inspect the audit log</Link></Card>
      <div className="grid gap-4 md:grid-cols-2"><Card><p className="eyebrow mb-1">Rubric</p><h2 className="text-lg font-bold">v{rubric?.version ?? "not configured"}</h2><p className="mt-1 text-xs text-[#645a6d]">Product owner publishes; admins apply. The engine reads weights from the active version.</p><Link href="/admin/rubric" className="mt-3 inline-block text-xs font-semibold text-[#7c5c9e] underline">Open rubric</Link></Card><Card><p className="eyebrow mb-1">Your stewardship</p><h2 className="text-lg font-bold">Capabilities</h2><div className="mt-2 flex flex-wrap gap-1">{current.capabilities.map((cap) => <span key={cap} className="pill">{cap}</span>)}</div><p className="mt-2 text-xs text-[#645a6d]">You cannot remove your own user-management capability.</p></Card></div>
      <Card className="border-[#d9cdf2] bg-[#f2e9f7]"><p className="text-sm font-bold">The line we do not cross</p><p className="mt-1 text-sm leading-relaxed text-[#645a6d]">No score, flag, or automated rule can suspend, terminate, remove, publicly shame, or down-rank a student. Admin tools correct records and open support; they do not punish.</p></Card>
    </div>
  );
}
