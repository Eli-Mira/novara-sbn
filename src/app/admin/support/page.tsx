import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { supportCase, user } from "@/db/schema";
import { requireCapability } from "@/lib/session";
import { Badge, Card } from "@/components/ui/card";
import { formatRelative } from "@/lib/utils";

export default async function AdminSupportQueuePage() {
  await requireCapability("support.access");
  const rows = await db.select({ supportCase, subject: user }).from(supportCase).innerJoin(user, eq(supportCase.subjectUserId, user.id)).orderBy(desc(supportCase.createdAt));
  return (
    <div className="space-y-3">
      <p className="text-sm text-[#645a6d]">Read with care. Private evidence is only visible with an open case, and each view is audited.</p>
      {rows.map(({ supportCase: item, subject }) => <Link key={item.id} href={"/support/" + item.id} className="block"><Card className="p-4 hover:bg-[#f7f0f7]"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{item.summary}</p><p className="mt-1 text-xs text-[#645a6d]">{subject.name} · {item.kind.replaceAll("_", " ")} · {formatRelative(item.createdAt)}</p></div><Badge tone={item.status === "resolved" ? "good" : "warn"}>{item.status.replaceAll("_", " ")}</Badge></div></Card></Link>)}
    </div>
  );
}
