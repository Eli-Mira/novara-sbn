import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const current = await getSession();
  const caps = current?.capabilities ?? [];
  const allowed = ["rubric.publish", "user.manage", "score.correct", "score.correct.approve", "moderation.manage", "support.access", "retention.manage"].some((cap) => caps.includes(cap));
  if (!current || !allowed) notFound();
  const links = [
    { href: "/admin", label: "Overview" },
    ...(caps.includes("score.correct") ? [{ href: "/admin/corrections", label: "Corrections" }] : []),
    ...(caps.includes("support.access") ? [{ href: "/admin/support", label: "Support queue" }] : []),
    ...(caps.includes("user.manage") ? [{ href: "/admin/users", label: "People" }] : []),
    ...(caps.includes("retention.manage") ? [{ href: "/admin/retention", label: "Retention" }] : []),
    ...(caps.includes("user.manage") ? [{ href: "/admin/audit", label: "Audit" }] : []),
    { href: "/admin/rubric", label: "Rubric" },
  ];
  return (
    <div className="container-page max-w-6xl py-8 md:py-10">
      <div className="mb-6"><p className="eyebrow mb-1">Stewardship</p><h1 className="text-2xl font-bold tracking-tight">Admin</h1><p className="text-xs text-[#645a6d]">Every action here is human, reasoned, and audited. No punitive automation.</p></div>
      <nav aria-label="Admin" className="mb-6 flex flex-wrap gap-1 border-b border-[#e2d5e2] pb-2">{links.map((item) => <Link key={item.href} href={item.href} className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#645a6d] hover:bg-[#efe4ef]">{item.label}</Link>)}</nav>
      {children}
    </div>
  );
}