import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { CheckCircle2, Lock } from "lucide-react";
import { db } from "@/db";
import { rubricVersion } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { getActiveRubric } from "@/lib/scoring-service";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { publishRubric } from "../actions";

export default async function AdminRubricPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const current = await requireOnboarded();
  const canPublish = current.capabilities.includes("rubric.publish");
  if (!canPublish && !current.capabilities.includes("score.correct")) notFound();
  const flags = await searchParams;
  const rubric = await getActiveRubric();
  const versions = await db.select().from(rubricVersion).where(eq(rubricVersion.status, "archived")).orderBy(rubricVersion.createdAt).limit(5);
  return (
    <div className="space-y-5">
      {flags.published ? <div role="status" className="rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">Rubric published. New submissions use it; old scores keep their version.</div> : null}
      {flags.error ? <div role="alert" className="rounded-xl border border-[#efbaba] bg-[#ffe9e9] p-3 text-sm text-[#7c2727]">{flags.error === "weights" ? "Weights must be whole numbers that sum to 100. Pure-attestation criteria must stay human." : flags.error === "version" ? "That version already exists, or the publish failed." : "Check the version and note."}</div> : null}
      <Card><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow mb-1">Active rubric</p><h2 className="text-2xl font-bold">v{rubric.version.version}</h2><p className="mt-1 text-xs text-[#645a6d]">Checksum {rubric.version.checksum.slice(0, 16)} · published {rubric.version.publishedAt?.toISOString().slice(0, 10)}</p></div><Badge tone="good">active</Badge></div><div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Scrollable table"><table className="w-full min-w-[640px] border-collapse text-sm"><thead><tr className="border-b border-[#cbbccb] text-left"><th className="py-2 pr-3">Criterion</th><th className="py-2 pr-3">Points</th><th className="py-2 pr-3">Human?</th><th className="py-2">Evidence</th></tr></thead><tbody className="[&_td]:border-b [&_td]:border-[#e2d5e2] [&_td]:py-2 [&_td]:pr-3">{rubric.records.map((item) => <tr key={item.id}><td className="font-semibold">{item.title}</td><td>{item.maxPoints}</td><td>{item.attestationRequired ? "yes" : "auto"}</td><td className="text-xs text-[#645a6d]">{item.evidenceRequired}</td></tr>)}</tbody></table></div></Card>

      {canPublish ? <Card className="border-[#d9cdf2] bg-[#f2e9f7]"><p className="eyebrow mb-1">Product owner</p><h2 className="text-xl font-bold">Publish a new version</h2><p className="mt-1 text-sm leading-relaxed text-[#645a6d]">Weights are read by the scoring engine. A new version affects new scores; existing scores keep their original rubric. Originality and verified difficulty must remain human-attested.</p><form action={publishRubric} className="mt-4 space-y-4"><div className="grid gap-4 sm:grid-cols-[180px_1fr]"><Field label="Version" htmlFor="version"><Input id="version" name="version" required placeholder="1.1.0" pattern="\d+\.\d+\.\d+" /></Field><Field label="Change note" htmlFor="note"><Input id="note" name="note" required minLength={20} maxLength={1000} placeholder="What changed and why?" /></Field></div><div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scrollable table"><table className="w-full min-w-[560px] text-sm"><thead><tr className="text-left text-xs text-[#645a6d]"><th className="py-1 pr-3">Criterion</th><th className="py-1 pr-3">Points</th><th className="py-1">Human attestation</th></tr></thead><tbody>{rubric.records.map((item) => { const pure = ["meaningful_originality", "verified_difficulty"].includes(item.code); return <tr key={item.id}><td className="py-1.5 pr-3 font-medium">{item.title}</td><td className="py-1.5 pr-3"><Input name={"points_" + item.code} type="number" min={0} max={100} defaultValue={item.maxPoints} aria-label={item.title + " points"} className="h-9 w-20" /></td><td className="py-1.5">{pure ? <span className="inline-flex items-center gap-1 text-xs text-[#645a6d]"><Lock size={12} aria-hidden="true" />Always human</span> : <input type="checkbox" name={"att_" + item.code} defaultChecked={item.attestationRequired} className="accent-[#2e2535]" aria-label={item.title + " requires attestation"} />}</td></tr>; })}</tbody></table></div><Button type="submit"><CheckCircle2 size={15} aria-hidden="true" />Publish and activate</Button></form></Card> : null}

      {versions.length > 0 ? <Card><p className="eyebrow mb-2">History</p><ul className="space-y-1 text-xs">{versions.map((item) => <li key={item.id} className="flex justify-between gap-2 border-b border-[#e2d5e2] py-1.5"><span>v{item.version} · {item.checksum.slice(0, 10)}</span><span className="text-[#645a6d]">{item.publishedAt?.toISOString().slice(0, 10)}</span></li>)}</ul></Card> : null}
      {!canPublish ? <p className="text-xs text-[#645a6d]">You can view the rubric but not publish it. Product-owner capability is required.</p> : null}
    </div>
  );
}