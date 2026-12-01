"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Menu, X } from "lucide-react";
import { useState } from "react";
import { authClient, useSession } from "@/lib/auth-client";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/discover", label: "Discover" },
  { href: "/dashboard", label: "Today" },
  { href: "/portfolio", label: "Portfolios" },
  { href: "/support", label: "Support" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { data, isPending } = useSession();
  const [open, setOpen] = useState(false);
  const user = data?.user;

  return (
    <header className="sticky top-0 z-40 border-b border-[#e2d5e2]/80 bg-[#f6efe7]/88 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="Novara home">
          <span aria-hidden="true" className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#7c5c9e]/40">
            <span className="h-3.5 w-3.5 rounded-full bg-[#c96f4a]" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#7c5c9e]" />
          </span>
          <span className="text-lg font-bold tracking-tight">Novara<span className="text-[#c96f4a]">.</span></span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className={cn("rounded-full px-3 py-2 text-sm font-medium text-[#645a6d] hover:bg-[#efe4ef] hover:text-[#2e2535]", pathname.startsWith(item.href) && "bg-[#efe4ef] text-[#2e2535]")}>{item.label}</Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {isPending ? <span className="h-9 w-24 animate-pulse rounded-full bg-[#eadfe9]" /> : user ? (
            <>
              <ButtonLink href="/builds/new" variant="secondary" size="sm">Share a build</ButtonLink>
              <Link href="/notifications" className="rounded-full p-2 hover:bg-[#efe4ef]" aria-label="Notifications"><Bell size={17} aria-hidden="true" /></Link>
              <Link href="/settings" className="flex items-center gap-2 rounded-full px-2 py-1.5 text-sm font-medium hover:bg-[#efe4ef]">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d9cdf2] text-xs font-bold text-[#4d3870]" aria-hidden="true">{user.name?.slice(0, 1).toUpperCase() ?? "?"}</span>
                <span className="max-w-24 truncate">{user.name}</span>
              </Link>
            </>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">Sign in</ButtonLink>
              <ButtonLink href="/signup" size="sm">Join Novara</ButtonLink>
            </>
          )}
        </div>

        <button type="button" className="rounded-full p-2 md:hidden" aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((v) => !v)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open ? (
        <div id="mobile-nav" className="border-t border-[#e2d5e2] bg-[#fffaf5] px-5 py-4 md:hidden">
          <nav aria-label="Mobile" className="grid gap-1">
            {nav.map((item) => <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 font-medium hover:bg-[#efe4ef]">{item.label}</Link>)}
          </nav>
          <div className="mt-3 grid gap-2">
            {user ? <><ButtonLink href="/builds/new" variant="secondary">Share a build</ButtonLink><ButtonLink href="/notifications" variant="outline">Notifications</ButtonLink><ButtonLink href="/settings" variant="outline">Account settings</ButtonLink></> : <><ButtonLink href="/login" variant="outline">Sign in</ButtonLink><ButtonLink href="/signup">Join Novara</ButtonLink></>}
          </div>
        </div>
      ) : null}
    </header>
  );
}

export function SignOutButton() {
  const router = useRouter();
  return <button type="button" className="text-sm font-semibold underline underline-offset-4" onClick={() => authClient.signOut({ fetchOptions: { onSuccess: () => { router.push("/"); router.refresh(); } } })}>Sign out</button>;
}