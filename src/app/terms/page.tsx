import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <div className="container-page max-w-3xl py-10 md:py-14">
      <p className="eyebrow mb-2">The agreement</p><h1 className="text-4xl font-bold tracking-tight">Terms for the pilot.</h1><p className="mt-3 text-sm leading-relaxed text-[#645a6d]">Effective 2026-11-30. This is a pilot with demo data. A production launch requires operator, legal, and safeguarding review.</p>
      <div className="mt-8 space-y-7 text-sm leading-7 text-[#4c4154]">
        <section><h2 className="text-xl font-bold">Who can use it</h2><p className="mt-2">Adults 18 or older who are students or early-career builders. One account per person. Do not share credentials or impersonate someone else. The pilot is single-tenant and invitation-oriented; account creation may be paused.</p></section>
        <section><h2 className="text-xl font-bold">Your work stays yours</h2><p className="mt-2">You keep ownership of your builds, code, writing, and artifacts. You grant Novara a limited licence to store, display to the audience you choose, and process the work for scoring and support. You can revoke a portfolio or delete your account subject to the retention rules.</p></section>
        <section><h2 className="text-xl font-bold">Honest evidence</h2><p className="mt-2">Submit work you made or contributed to, credit collaborators, and describe limitations honestly. Do not upload malware, other people&apos;s private data, secrets, or content you lack permission to share. Automated checks are not a guarantee of security or correctness.</p></section>
        <section><h2 className="text-xl font-bold">Scores are not punishments</h2><p className="mt-2">A score is an evidence-based, itemized starting point. It cannot suspend, remove, publicly shame, or automatically down-rank you. Human review and correction are available. Abuse of the review process can lead to a human moderation decision, never an automated one.</p></section>
        <section><h2 className="text-xl font-bold">Acceptable use</h2><ul className="mt-2 list-disc space-y-1.5 pl-5"><li>No harassment, hate, doxxing, or non-consensual intimate content.</li><li>No scraping other students&apos; data, credential stuffing, or attempts to bypass authorization.</li><li>No uploading regulated data, health records, or data about minors.</li><li>No using the network to sell academic work or misrepresent authorship.</li></ul></section>
        <section><h2 className="text-xl font-bold">Availability and changes</h2><p className="mt-2">The pilot may change or pause. We will give notice of material changes to these terms or the rubric. Continued use after notice means acceptance. Free-tier infrastructure is not a guaranteed service level.</p></section>
        <section><h2 className="text-xl font-bold">Contact and complaints</h2><p className="mt-2">Open a <Link href="/support/new" className="font-semibold underline">support note</Link> for a complaint or accessibility issue. Include what happened and what would help. No retaliation for good-faith reports.</p></section>
      </div>
    </div>
  );
}