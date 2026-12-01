import { db } from "@/db";
import { adminCapability, user } from "@/db/schema";
import { requireCapability } from "@/lib/session";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { grantCapability, revokeCapability } from "../actions";

const caps = ["rubric.publish", "user.manage", "score.correct", "score.correct.approve", "moderation.manage", "support.access", "retention.manage"];

export default async function AdminUsersPage() {
  const current = await requireCapability("user.manage");
  const people = await db.select().from(user).orderBy(user.createdAt);
  const grants = await db.select().from(adminCapability);
  const byUser = new Map<string, string[]>();
  for (const grant of grants) byUser.set(grant.userId, [...(byUser.get(grant.userId) ?? []), grant.capability]);
  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-[#645a6d]">Capabilities are explicit and audited. No capability can suspend or delete a student. Removing support access does not retroactively hide an audit record.</p>
      {people.map((person) => <Card key={person.id} className="p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{person.name} {person.id === current.user.id ? <span className="pill">you</span> : null}</p><p className="text-xs text-[#645a6d]">{person.email} · joined {formatDate(person.createdAt)} · {person.emailVerified ? "verified" : "unverified"}</p><div className="mt-2 flex flex-wrap gap-1">{(byUser.get(person.id) ?? []).map((cap) => <span key={cap} className="pill">{cap}<form action={revokeCapability.bind(null, person.id, cap)} className="ml-1 inline"><button type="submit" className="text-[#7c2727] underline" aria-label={"Revoke " + cap}>×</button></form></span>)}</div></div><form action={grantCapability.bind(null, person.id)} className="flex items-end gap-2"><label htmlFor={"cap-" + person.id} className="sr-only">Capability</label><select id={"cap-" + person.id} name="capability" className="h-9 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-xs" defaultValue="support.access">{caps.filter((cap) => !(byUser.get(person.id) ?? []).includes(cap)).map((cap) => <option key={cap} value={cap}>{cap}</option>)}</select><Button type="submit" size="sm" variant="outline">Grant</Button></form></div></Card>)}
    </div>
  );
}
