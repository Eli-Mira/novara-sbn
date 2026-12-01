import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Compass, HeartHandshake, Lock, Sparkles } from "lucide-react";
import { requireOnboarded } from "@/lib/session";
import { dashboardData } from "@/lib/data";
import { formatRelative, scoreTone } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { Avatar, Badge, Card, CardHeader, Empty, Progress } from "@/components/ui/card";

export const metadata: Metadata = { title: "Today" };

export default async function DashboardPage() {
  const current = await requireOnboarded();
  const data = await dashboardData(current);
  const firstName = current.user.name.split(" ")[0];
  const primary = data.tasks[0];
  const day = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());

  return (
    <div className="container-page max-w-6xl py-8 md:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">{day}</p>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Good to see you, {firstName}.</h1>
          <p className="mt-1 text-sm text-[#645a6d]">A small next step is enough. Your score is private.</p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/discover" variant="outline" size="sm"><Compass size={15} aria-hidden="true" /> Discover</ButtonLink>
          <ButtonLink href="/builds/new" variant="secondary" size="sm"><Sparkles size={15} aria-hidden="true" /> Share a build</ButtonLink>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_.65fr]">
        <div className="space-y-5">
          <Card className="relative overflow-hidden border-[#d9cdf2] bg-gradient-to-br from-[#fffaf5] to-[#f2e9f7]">
            <div className="relative z-10">
              <p className="eyebrow mb-2">One next step</p>
              {primary ? (
                <>
                  <h2 className="max-w-2xl text-2xl font-bold leading-tight tracking-tight">{primary.task.title}</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#645a6d]">{primary.task.description}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Badge tone="info">{primary.project.title}</Badge>
                    <Badge tone={primary.task.status === "in_progress" ? "warn" : "default"}>{primary.task.status.replace("_", " ")}</Badge>
                    <span className="text-xs text-[#645a6d]">Due {formatRelative(primary.task.dueAt)}</span>
                  </div>
                  <ButtonLink href={"/projects/" + primary.project.id} className="mt-5">Open the project <ArrowRight size={16} aria-hidden="true" /></ButtonLink>
                </>
              ) : (
                <><h2 className="text-2xl font-bold">Nothing is assigned to you.</h2><p className="mt-2 text-sm text-[#645a6d]">Rest is allowed. If you want a small next step, pick one from a project or browse a studio.</p><ButtonLink href="/discover" className="mt-5" variant="outline">Look around</ButtonLink></>
              )}
            </div>
            <div aria-hidden="true" className="absolute -right-10 -top-10 h-40 w-40 rounded-full border border-[#cbbccb]/40" />
            <div aria-hidden="true" className="absolute -bottom-14 right-16 h-32 w-32 rounded-full border border-[#cbbccb]/30" />
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader eyebrow="This week" title="Your rhythm" description="A check-in is a note to your team, not a performance." action={<CalendarDays size={18} className="text-[#7c5c9e]" aria-hidden="true" />} />
              {data.projects.length === 0 ? <Empty title="No project yet" action={<ButtonLink href="/discover" variant="outline" size="sm">Find a studio</ButtonLink>}>Join a studio or apply to a small idea to start.</Empty> : (
                <div className="space-y-3">
                  {data.projects.slice(0, 2).map(({ project, studio }) => {
                    const latest = data.cadence.find((c) => c.entry.projectId === project.id);
                    return (
                      <div key={project.id} className="rounded-xl border border-[#e2d5e2] p-3.5">
                        <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold">{project.title}</p><span className="text-[11px] text-[#645a6d]">{studio.name}</span></div>
                        <p className="mt-1 text-xs leading-relaxed text-[#645a6d]">{latest ? latest.entry.summary : "No check-in yet. The first one can be three sentences."}</p>
                        {latest ? <p className="mt-2 text-[11px] text-[#7c5c9e]">Last note {formatRelative(latest.entry.createdAt)}</p> : null}
                      </div>
                    );
                  })}
                  <ButtonLink href={"/projects/" + data.projects[0].project.id} variant="ghost" size="sm" className="px-0">Write a check-in <ArrowRight size={14} aria-hidden="true" /></ButtonLink>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader eyebrow="Private" title="Your build scores" description="Only you see these. Scores never change your access." action={<Lock size={18} className="text-[#7c5c9e]" aria-hidden="true" />} />
              {data.builds.length === 0 ? <Empty title="No build shared yet">When you share a build, you choose the evidence. The score is yours first.</Empty> : (
                <div className="space-y-3">
                  {data.builds.map(({ build, score }) => (
                    <Link key={build.id} href={"/builds/" + build.id} className="block rounded-xl border border-[#e2d5e2] p-3.5 transition hover:bg-[#f7f0f7]">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold">{build.title}</p>
                        {score ? <span className={"pill " + scoreTone(score.event.totalPoints)}>{score.event.totalPoints}/110</span> : <Badge>draft</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-[#645a6d]">{score ? score.event.status.replace("_", " ") + " · " + score.event.confidence + " confidence" : "Awaiting scoring"}</p>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card>
            <CardHeader eyebrow="Your studios" title="Small rooms, not a feed" action={<Compass size={18} className="text-[#7c5c9e]" aria-hidden="true" />} />
            {data.studios.length === 0 ? <Empty title="You are not in a studio yet" action={<ButtonLink href="/discover" variant="outline" size="sm">Browse studios</ButtonLink>}>Studios are small groups with a shared practice. Start by looking around.</Empty> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {data.studios.map(({ studio, role }) => (
                  <Link key={studio.id} href={"/studios/" + studio.slug} className="flex items-center gap-3 rounded-xl border border-[#e2d5e2] p-3.5 hover:bg-[#f7f0f7]">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e3e9f6] text-sm font-bold text-[#4d3870]" aria-hidden="true">{studio.name.slice(0, 1)}</span>
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{studio.name}</span><span className="block text-xs capitalize text-[#645a6d]">{role}</span></span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <div className="flex items-center gap-3">
              <Avatar name={current.user.name} size={48} />
              <div className="min-w-0"><p className="truncate font-bold">{current.user.name}</p><p className="truncate text-xs text-[#645a6d]">{current.profile?.headline}</p></div>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">{(current.profile?.skills ?? []).slice(0, 5).map((skill) => <span key={skill} className="pill">{skill}</span>)}</div>
            <div className="mt-5"><Progress value={(current.profile?.availabilityHours ?? 0) * 10} label={"~" + (current.profile?.availabilityHours ?? 0) + " hours available / week"} /></div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold text-[#7c5c9e]"><Link href="/settings" className="underline underline-offset-2">Edit profile</Link><Link href={"/portfolio"} className="underline underline-offset-2">Portfolio</Link></div>
          </Card>

          <Card>
            <CardHeader eyebrow="Notifications" title="Worth a look" />
            {data.notifications.length === 0 ? <p className="text-sm text-[#645a6d]">Nothing new. The quiet is real.</p> : (
              <ul className="space-y-3">
                {data.notifications.map((item) => (
                  <li key={item.id} className="text-sm"><Link href={item.href ?? "/notifications"} className="font-semibold hover:underline">{item.title}</Link><p className="mt-0.5 text-xs leading-relaxed text-[#645a6d]">{item.body}</p></li>
                ))}
              </ul>
            )}
            <Link href="/notifications" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#7c5c9e]">All notifications <ArrowRight size={13} aria-hidden="true" /></Link>
          </Card>

          <Card className="border-[#cfe3d6] bg-[#f2f8f3]">
            <HeartHandshake size={20} className="mb-2 text-[#27603b]" aria-hidden="true" />
            <p className="text-sm font-bold">Need a human?</p>
            <p className="mt-1 text-xs leading-relaxed text-[#4c6153]">A low score is not a punishment. Ask for a review or a hand with the next step.</p>
            <ButtonLink href="/support" variant="outline" size="sm" className="mt-3">Talk to support</ButtonLink>
          </Card>
        </aside>
      </div>
    </div>
  );
}