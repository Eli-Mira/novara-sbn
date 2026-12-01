import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc } from "drizzle-orm";
import { ArrowLeft, Mail } from "lucide-react";
import { db } from "@/db";
import { emailOutbox } from "@/db/schema";
import { Card } from "@/components/ui/card";
import { formatRelative } from "@/lib/utils";

export const metadata: Metadata = { title: "Demo mail outbox", robots: { index: false, follow: false } };

function firstLink(value: string) {
  const match = value.match(/https?:\/\/[^"'\s<>]+/);
  return match ? match[0].replace(/&amp;/g, "&") : null;
}

export default async function DevMailPage() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true" || process.env.NODE_ENV === "production") notFound();
  const messages = await db.select().from(emailOutbox).orderBy(desc(emailOutbox.createdAt)).limit(20);
  return (
    <div className="container-page max-w-3xl py-8 md:py-10">
      <Link href="/login" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link>
      <div className="mb-4"><p className="eyebrow mb-1">Local demo only</p><h1 className="text-3xl font-bold tracking-tight">Mail outbox</h1><p className="mt-2 text-sm leading-relaxed text-[#645a6d]">Verification, reset, and notification emails land here instead of a real inbox. Never enable demo mode in production.</p></div>
      {messages.length === 0 ? <Card><p className="text-sm text-[#645a6d]">No messages yet. Request a verification or reset link.</p></Card> : <ul className="space-y-3">{messages.map((message) => { const link = firstLink(message.text) ?? firstLink(message.html); return <li key={message.id}><Card><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="flex items-center gap-1.5 text-sm font-bold"><Mail size={14} aria-hidden="true" />{message.subject}</p><p className="text-[11px] text-[#645a6d]">To {message.to} · {formatRelative(message.createdAt)} · {message.status}</p></div></div><p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#4c4154]">{message.text.slice(0, 600)}</p>{link ? <a href={link} className="mt-3 inline-flex rounded-lg bg-[#2e2535] px-3 py-2 text-xs font-semibold text-white">Open the link</a> : null}</Card></li>; })}</ul>}
    </div>
  );
}
