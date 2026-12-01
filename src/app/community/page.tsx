import type { Metadata } from "next";
import Link from "next/link";
import { HeartHandshake, MessageCircle, ShieldCheck, Users } from "lucide-react";

export const metadata: Metadata = { title: "Community commitments" };

export default function CommunityPage() {
  return (
    <div className="container-page max-w-3xl py-10 md:py-14">
      <p className="eyebrow mb-2">Community</p><h1 className="text-4xl font-bold tracking-tight">Build together without turning people into metrics.</h1><p className="mt-3 text-sm leading-relaxed text-[#645a6d]">These are the commitments we design against. They are not decorative values; they constrain the product.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="card p-5"><Users size={18} className="mb-2 text-[#7c5c9e]" aria-hidden="true" /><h2 className="font-bold">Credit is specific</h2><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">Every build names who did what. “We all helped” is not a contribution statement.</p></div>
        <div className="card p-5"><MessageCircle size={18} className="mb-2 text-[#7c5c9e]" aria-hidden="true" /><h2 className="font-bold">Ask before assuming</h2><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">A missed deadline is information, not a verdict. Leads ask what changed before changing scope.</p></div>
        <div className="card p-5"><ShieldCheck size={18} className="mb-2 text-[#27603b]" aria-hidden="true" /><h2 className="font-bold">No punitive automation</h2><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">Scores never suspend, remove, down-rank, or publicly shame. A human support path handles harm and improvement.</p></div>
        <div className="card p-5"><HeartHandshake size={18} className="mb-2 text-[#c96f4a]" aria-hidden="true" /><h2 className="font-bold">Access is part of quality</h2><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">Keyboard, screen reader, contrast, motion, and small screens are reviewed as craft, not charity.</p></div>
      </div>
      <h2 className="mt-10 text-xl font-bold">If something goes wrong</h2><p className="mt-2 text-sm leading-relaxed text-[#645a6d]">Use <Link href="/support/new" className="font-semibold underline">support</Link> or the report control in context. A person reads it. We do not publish a leaderboard of reports, and we do not retaliate for good-faith reports. For immediate danger, contact local emergency services.</p>
      <div className="mt-6 rounded-xl border border-[#d9cdf2] bg-[#f2e9f7] p-4 text-sm"><strong>Pilot boundary:</strong> 18+ only, demo data, single tenant. Do not upload real student records or regulated data.</div>
    </div>
  );
}
