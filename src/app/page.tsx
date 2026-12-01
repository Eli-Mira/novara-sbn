import Link from "next/link";
import { ArrowRight, BadgeCheck, Compass, FileCheck2, HeartHandshake, Orbit, ShieldCheck, Sparkles, Users } from "lucide-react";
import { getSession } from "@/lib/session";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default async function HomePage() {
  const current = await getSession();
  return (
    <>
      <section className="container-page pt-10 pb-16 md:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_.95fr]">
          <div className="fade-up">
            <p className="eyebrow mb-4">For student builders, 18+</p>
            <h1 className="max-w-[16ch] text-[2.6rem] font-bold leading-[1.02] tracking-[-0.035em] md:text-[4.1rem]">
              Find your people.<br />{" "}Ship something <span className="relative inline-block text-[#7c5c9e]">real<svg aria-hidden="true" viewBox="0 0 160 18" className="absolute -bottom-2 left-0 h-3 w-full text-[#ffb38f]" preserveAspectRatio="none"><path d="M2 13C40 3 95 2 158 9" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" /></svg></span>.
            </h1>
            <p className="mt-7 max-w-[52ch] text-lg leading-relaxed text-[#645a6d]">
              Novara is a network for students who make things. Join a small studio, form a team, and build a real project — with evidence of what <em>you</em> actually did, not a leaderboard of who posted most.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href={current ? "/dashboard" : "/signup"} size="lg">
                {current ? "Go to today" : "Start your orbit"} <ArrowRight size={18} aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/discover" variant="outline" size="lg">Look around first</ButtonLink>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#645a6d]">
              <span className="inline-flex items-center gap-2"><ShieldCheck size={16} aria-hidden="true" /> Scores are private by default</span>
              <span className="inline-flex items-center gap-2"><HeartHandshake size={16} aria-hidden="true" /> No score removes you</span>
            </div>
          </div>

          <div className="orbit-stage fade-up min-h-[380px] p-6 md:min-h-[480px] md:p-10" aria-label="An abstract orbit of student projects">
            <div className="relative z-10 flex h-full min-h-[330px] flex-col justify-between md:min-h-[400px]">
              <div className="flex items-start justify-between">
                <span className="pill bg-[#fffaf5]/80"><Sparkles size={13} aria-hidden="true" /> pilot constellation</span>
                <span className="text-xs font-semibold tracking-wide text-[#7c5c9e]">EST. 2026</span>
              </div>
              <div className="relative mx-auto my-8 flex h-56 w-56 items-center justify-center md:h-72 md:w-72">
                <div className="orbit-line drift absolute inset-0" />
                <div className="orbit-line absolute inset-8 rotate-[22deg]" />
                <div className="orbit-line absolute inset-16" />
                <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-[#ffd3b6] via-[#ffc9d9] to-[#d9cdf2] shadow-[0_20px_60px_-20px_rgba(124,92,158,.65)] md:h-24 md:w-24" />
                <div className="orbit-dot left-5 top-16 md:left-7" />
                <div className="orbit-dot right-8 top-10 !bg-[#7c5c9e]" />
                <div className="orbit-dot bottom-12 right-16 !bg-[#6f8d78]" />
                <span className="absolute left-0 top-7 rounded-full border border-[#e2d5e2] bg-[#fffaf5]/90 px-2.5 py-1 text-[11px] font-semibold">StudyBuddy</span>
                <span className="absolute right-0 bottom-7 rounded-full border border-[#e2d5e2] bg-[#fffaf5]/90 px-2.5 py-1 text-[11px] font-semibold">Orbit Health</span>
              </div>
              <div className="flex items-end justify-between gap-4">
                <p className="max-w-[24ch] text-sm leading-snug text-[#4c4154]">A small, human-scale network. Three studios. Real shipped work.</p>
                <span className="text-[11px] uppercase tracking-[0.18em] text-[#7c5c9e]">Novara.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page pb-16">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Compass, title: "Find a studio", copy: "Browse small student studios with a point of view, not an infinite feed. Apply to one idea at a time.", href: "/discover" },
            { icon: Users, title: "Build with a team", copy: "Milestones, tasks, weekly check-ins, and decisions live in one calm place. Handoffs are visible.", href: "/discover" },
            { icon: FileCheck2, title: "Prove your part", copy: "A build is more than a repo. Attach artifacts and write your contribution. Evidence beats vibes.", href: "/transparency" },
          ].map((item) => (
            <Card key={item.title} className="group flex flex-col">
              <item.icon className="mb-5 text-[#7c5c9e]" size={24} aria-hidden="true" />
              <h2 className="text-lg font-bold">{item.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-[#645a6d]">{item.copy}</p>
              <Link href={item.href} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]">Explore <ArrowRight size={14} aria-hidden="true" /></Link>
            </Card>
          ))}
        </div>
      </section>

      <section className="container-page pb-16">
        <div className="grid gap-8 rounded-[24px] border border-[#d9cdf2] bg-[#efe4ef]/70 p-6 md:grid-cols-[.8fr_1.2fr] md:p-10">
          <div>
            <p className="eyebrow mb-3">A different kind of score</p>
            <h2 className="text-3xl font-bold leading-tight tracking-tight md:text-4xl">Evidence, not surveillance.</h2>
            <p className="mt-4 text-sm leading-relaxed text-[#645a6d]">The rubric is public. The score is yours. A low score is a signal to offer help — never a reason to suspend, remove, or shame you.</p>
            <ButtonLink href="/transparency" variant="outline" className="mt-6">Read how scoring works</ButtonLink>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: BadgeCheck, title: "Versioned rubric", copy: "Every score is reproducible against the rubric active at submission." },
              { icon: ShieldCheck, title: "Private by default", copy: "Only you see your score unless you choose to publish a portfolio." },
              { icon: HeartHandshake, title: "Human appeal", copy: "Disagree? A person reviews it. Corrections are audited." },
              { icon: Orbit, title: "No dark patterns", copy: "No streaks that punish rest. No public ranking. No engagement traps." },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-[#e2d5e2] bg-[#fffaf5]/80 p-4">
                <item.icon size={18} className="mb-3 text-[#7c5c9e]" aria-hidden="true" />
                <p className="text-sm font-bold">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#645a6d]">{item.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {process.env.NEXT_PUBLIC_DEMO_MODE === "true" ? (
        <section className="container-page pb-16">
          <Card className="border-dashed">
            <p className="eyebrow mb-2">Demo pilot</p>
            <h2 className="text-xl font-bold">Kick the tires with a demo account</h2>
            <p className="mt-2 text-sm text-[#645a6d]">Use <strong>admin@novara.dev</strong> or <strong>lina@novara.dev</strong> with password <strong>novara2026</strong>. Demo data only; no real student records.</p>
            <ButtonLink href="/login" variant="secondary" className="mt-4">Open demo sign-in <ArrowRight size={15} aria-hidden="true" /></ButtonLink>
          </Card>
        </section>
      ) : null}

      <section className="container-page pb-10">
        <div className="flex flex-col items-start justify-between gap-5 rounded-[24px] bg-[#2e2535] p-7 text-[#fffaf5] md:flex-row md:items-center md:p-10">
          <div>
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Bring the thing you keep sketching.</h2>
            <p className="mt-2 max-w-xl text-sm text-[#d9cdf2]">You do not need a polished idea. You need a small first release and someone to build it with.</p>
          </div>
          <ButtonLink href={current ? "/dashboard" : "/signup"} variant="secondary" size="lg">{current ? "Open today" : "Join the pilot"}</ButtonLink>
        </div>
      </section>
    </>
  );
}