import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Bell, CheckCheck } from "lucide-react";
import { db } from "@/db";
import { notification } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { Empty } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatRelative } from "@/lib/utils";
import { markAllRead } from "./actions";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const current = await requireUser();
  const rows = await db.select().from(notification).where(eq(notification.userId, current.user.id)).orderBy(desc(notification.createdAt)).limit(50);
  const unread = rows.filter((item) => !item.readAt).length;
  return (
    <div className="container-page max-w-2xl py-8 md:py-10">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow mb-2">Notifications</p><h1 className="text-3xl font-bold tracking-tight">What changed.</h1><p className="mt-1 text-sm text-[#645a6d]">{unread} unread · a score never triggers a punitive notice.</p></div>{unread > 0 ? <form action={markAllRead}><Button type="submit" size="sm" variant="outline"><CheckCheck size={15} aria-hidden="true" />Mark all read</Button></form> : null}</div>
      {rows.length === 0 ? <Empty title="Nothing yet" action={<Link href="/discover" className="text-xs font-semibold text-[#7c5c9e] underline">Find a studio</Link>}>Build and teamwork updates will appear here. We do not send engagement nudges.</Empty> : <div className="space-y-2">{rows.map((item) => <Link key={item.id} href={item.href ?? "/dashboard"} className={"block rounded-xl border p-4 hover:bg-[#f7f0f7] " + (item.readAt ? "border-[#e2d5e2] bg-[#fffaf5]/60" : "border-[#d9cdf2] bg-[#f7f0fb]")}><div className="flex items-start gap-3"><span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#efe4ef]" aria-hidden="true"><Bell size={14} className="text-[#7c5c9e]" /></span><div className="min-w-0"><p className="text-sm font-semibold">{item.title}</p>{item.body ? <p className="mt-0.5 text-xs leading-relaxed text-[#645a6d]">{item.body}</p> : null}<p className="mt-1 text-[11px] text-[#645a6d]">{formatRelative(item.createdAt)}{!item.readAt ? " · unread" : ""}</p></div></div></Link>)}</div>}
    </div>
  );
}