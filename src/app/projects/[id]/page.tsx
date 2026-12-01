import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { ArrowLeft, CalendarClock, CheckCircle2, Circle, Clock, FileText, Lock, MessageSquare, Plus, Target } from "lucide-react";
import { db } from "@/db";
import { build, cadenceEntry, milestone, project, projectMember, studio as studioTable, task, taskComment, user } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { getLatestScore } from "@/lib/scoring-service";
import { resolveEvidenceAccess } from "@/lib/evidence-access";
import { Avatar, Badge, Card, CardHeader, Empty, Progress } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { formatDate, formatRelative, scoreTone } from "@/lib/utils";
import { addCadence, addComment, createMilestone, createTask, setTaskStatus } from "../actions";

export const metadata: Metadata = { title: "Project" };
const statusIcon = { todo: Circle, in_progress: Clock, blocked: Clock, done: CheckCircle2 } as const;

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const current = await requireOnboarded();
  const { id } = await params;
  const rows = await db.select({ project, studio: studioTable }).from(project).innerJoin(studioTable, eq(project.studioId, studioTable.id)).where(eq(project.id, id)).limit(1);
  if (!rows[0]) notFound();
  const { project: item, studio: room } = rows[0];
  const members = await db.select({ user, role: projectMember.role }).from(projectMember).innerJoin(user, eq(projectMember.userId, user.id)).where(eq(projectMember.projectId, id));
  const me = members.find((member) => member.user.id === current.user.id);
  if (!me) notFound();

  const [milestones, tasks, comments, cadence, builds] = await Promise.all([
    db.select().from(milestone).where(eq(milestone.projectId, id)).orderBy(asc(milestone.dueAt)),
    db.select({ task, assignee: user }).from(task).leftJoin(user, eq(task.assigneeId, user.id)).where(eq(task.projectId, id)).orderBy(asc(task.dueAt)),
    db.select({ comment: taskComment, author: user, taskTitle: task.title }).from(taskComment).innerJoin(task, eq(taskComment.taskId, task.id)).innerJoin(user, eq(taskComment.authorId, user.id)).where(eq(task.projectId, id)).orderBy(desc(taskComment.createdAt)).limit(8),
    db.select({ entry: cadenceEntry, author: user }).from(cadenceEntry).innerJoin(user, eq(cadenceEntry.authorId, user.id)).where(eq(cadenceEntry.projectId, id)).orderBy(desc(cadenceEntry.createdAt)).limit(5),
    db.select({ build }).from(build).where(eq(build.projectId, id)).orderBy(desc(build.createdAt)),
  ]);
  const scoredBuilds = [];
  for (const row of builds) {
    const latest = await getLatestScore(row.build.id);
    const access = latest ? await resolveEvidenceAccess(current, row.build.id) : null;
    if (latest && (row.build.submittedBy === current.user.id || (current.capabilities.includes("score.correct") && access?.mode !== "member"))) {
      scoredBuilds.push({ ...row, latest });
    } else {
      scoredBuilds.push({ ...row, latest: null });
    }
  }
  const done = tasks.filter((row) => row.task.status === "done").length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="container-page max-w-6xl py-8 md:py-10">
      <Link href="/dashboard" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to today</Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="mb-2 flex flex-wrap gap-1.5"><Badge tone="info">{item.category}</Badge><Badge tone="good">{item.status}</Badge><span className="pill">{room.name}</span></div>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{item.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#645a6d]">{item.summary}</p>
          <div className="mt-3 flex -space-x-2">{members.map(({ user }) => <Avatar key={user.id} name={user.name} size={28} />)}</div>
        </div>
        <div className="flex flex-wrap gap-2"><ButtonLink href={"/builds/new?project=" + item.id} variant="secondary" size="sm"><Plus size={15} aria-hidden="true" /> Share a build</ButtonLink><ButtonLink href={"/support/new?project=" + item.id} variant="outline" size="sm">Ask for help</ButtonLink></div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="eyebrow">Tasks done</p><p className="mt-1 text-2xl font-bold">{done}/{tasks.length}</p><Progress value={pct} label={pct + "% complete"} /></Card>
        <Card className="p-4"><p className="eyebrow">Next milestone</p><p className="mt-1 text-lg font-bold">{milestones.find((m) => m.status !== "done")?.title ?? "None yet"}</p><p className="text-xs text-[#645a6d]">{milestones.find((m) => m.status !== "done")?.dueAt ? "Due " + formatDate(milestones.find((m) => m.status !== "done")!.dueAt) : "No date"}</p></Card>
        <Card className="p-4"><p className="eyebrow">Your role</p><p className="mt-1 text-lg font-bold capitalize">{me.role}</p><p className="text-xs text-[#645a6d]">Check in weekly. Rest is allowed.</p></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
        <div className="space-y-6">
          <section aria-labelledby="tasks-heading">
            <div className="mb-3 flex items-end justify-between"><div><p className="eyebrow mb-1">Execution</p><h2 id="tasks-heading" className="text-xl font-bold">Tasks</h2></div><span className="text-xs text-[#645a6d]">{tasks.length} total</span></div>
            <div className="space-y-2">
              {tasks.length === 0 ? <Empty title="No tasks yet">Start with one small, finishable step.</Empty> : tasks.map(({ task: t, assignee }) => {
                const Icon = statusIcon[t.status as keyof typeof statusIcon] ?? Circle;
                return (
                  <Card key={t.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <Icon size={18} className={t.status === "done" ? "mt-0.5 text-[#27603b]" : "mt-0.5 text-[#7c5c9e]"} aria-label={t.status} />
                      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className={"font-semibold " + (t.status === "done" ? "text-[#645a6d] line-through" : "")}>{t.title}</p><Badge tone={t.priority === "high" ? "warn" : "default"}>{t.priority}</Badge></div><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">{t.description}</p><div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#645a6d]"><span className="inline-flex items-center gap-1"><CalendarClock size={12} aria-hidden="true" />{t.dueAt ? formatRelative(t.dueAt) : "no date"}</span>{assignee ? <span>· {assignee.name}</span> : null}<span>· {t.status.replace("_", " ")}</span></div>
                        <details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-[#7c5c9e]">Update or comment</summary><div className="mt-2 space-y-2"><form action={setTaskStatus.bind(null, id, t.id)} className="flex flex-wrap items-center gap-2"><select name="status" defaultValue={t.status} className="h-9 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-xs" aria-label="Task status">{["todo", "in_progress", "blocked", "done"].map((status) => <option key={status} value={status}>{status.replace("_", " ")}</option>)}</select><Button type="submit" size="sm" variant="outline">Save status</Button></form><form action={addComment.bind(null, id, t.id)} className="flex gap-2"><Input name="body" placeholder="A short comment or handoff note" aria-label="Comment" /><Button type="submit" size="sm" variant="ghost">Post</Button></form></div></details>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
            <details className="mt-3 rounded-xl border border-[#e2d5e2] bg-[#fffaf5] p-4"><summary className="cursor-pointer text-sm font-semibold text-[#7c5c9e]">Add a task</summary><form action={createTask.bind(null, id)} className="mt-3 space-y-3"><Input name="title" placeholder="One finishable step" required aria-label="Task title" /><Textarea name="description" placeholder="What does done look like? Keep it small." required aria-label="Task description" /><div className="grid gap-2 sm:grid-cols-3"><select name="priority" defaultValue="medium" className="h-10 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-sm" aria-label="Priority"><option value="low">low</option><option value="medium">medium</option><option value="high">high</option></select><Input type="date" name="dueAt" aria-label="Due date" /><select name="milestoneId" defaultValue="" className="h-10 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-sm" aria-label="Milestone"><option value="">No milestone</option>{milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></div><Button type="submit" size="sm">Add task</Button></form></details>
          </section>

          <section aria-labelledby="cadence-heading">
            <div className="mb-3"><p className="eyebrow mb-1">Rhythm</p><h2 id="cadence-heading" className="text-xl font-bold">Check-ins</h2></div>
            <Card>
              <form action={addCadence.bind(null, id)} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2"><select name="kind" defaultValue="weekly" className="h-9 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-sm" aria-label="Check-in cadence"><option value="daily">daily</option><option value="weekly">weekly</option><option value="monthly">monthly</option></select><span className="text-xs text-[#645a6d]">A note to the team, not a performance.</span></div>
                <Textarea name="summary" required minLength={20} maxLength={1200} placeholder="What moved? What did you learn? What changed your mind?" aria-label="Check-in summary" />
                <div className="grid gap-2 sm:grid-cols-2"><Input name="blockers" placeholder="Blockers (optional)" aria-label="Blockers" /><Input name="nextStep" placeholder="Next small step (optional)" aria-label="Next step" /></div>
                <Button type="submit" size="sm" variant="outline">Post check-in</Button>
              </form>
            </Card>
            <div className="mt-3 space-y-2">
              {cadence.length === 0 ? <p className="text-sm text-[#645a6d]">No check-ins yet. The first one can be three sentences.</p> : cadence.map(({ entry, author }) => (
                <div key={entry.id} className="rounded-xl border border-[#e2d5e2] bg-[#fffaf5]/60 p-3.5"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold">{author.name} · <span className="capitalize">{entry.kind}</span></p><span className="text-[11px] text-[#645a6d]">{formatRelative(entry.createdAt)}</span></div><p className="mt-1 text-sm leading-relaxed">{entry.summary}</p>{entry.blockers ? <p className="mt-1 text-xs text-[#8a5a2b]">Blocker: {entry.blockers}</p> : null}{entry.nextStep ? <p className="mt-1 text-xs text-[#645a6d]">Next: {entry.nextStep}</p> : null}</div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader eyebrow="Milestones" title="The shape of the work" action={<Target size={17} className="text-[#7c5c9e]" aria-hidden="true" />} />
            {milestones.length === 0 ? <p className="text-sm text-[#645a6d]">No milestones yet.</p> : <ol className="space-y-3">{milestones.map((m) => <li key={m.id} className="border-l-2 border-[#d9cdf2] pl-3"><p className="text-sm font-semibold">{m.title}</p><p className="text-[11px] text-[#645a6d]">{m.status} · {m.dueAt ? formatDate(m.dueAt) : "no date"}</p></li>)}</ol>}
            <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-[#7c5c9e]">Add milestone</summary><form action={createMilestone.bind(null, id)} className="mt-2 space-y-2"><Input name="title" placeholder="Milestone" required aria-label="Milestone title" /><Input name="description" placeholder="What proves it?" aria-label="Milestone description" /><Input type="date" name="dueAt" aria-label="Milestone due date" /><Button type="submit" size="sm" variant="outline">Add</Button></form></details>
          </Card>

          <Card>
            <CardHeader eyebrow="Builds" title="Evidence, not vibes" action={<FileText size={17} className="text-[#7c5c9e]" aria-hidden="true" />} />
            {scoredBuilds.length === 0 ? <p className="text-sm text-[#645a6d]">No build shared yet. A build can be a demo, a repo, a document, or a prototype.</p> : <div className="space-y-3">{scoredBuilds.map(({ build: b, latest }) => <Link key={b.id} href={"/builds/" + b.id} className="block rounded-xl border border-[#e2d5e2] p-3 hover:bg-[#f7f0f7]"><div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold">{b.title}</p>{latest ? <span className={"pill " + scoreTone(latest.event.totalPoints)}>{latest.event.totalPoints}</span> : <Lock size={13} className="text-[#645a6d]" aria-label="Score private" />}</div><p className="mt-1 text-xs text-[#645a6d]">{latest ? "Your score (private)" : "Score visible to the builder only"}</p></Link>)}</div>}
          </Card>

          <Card>
            <CardHeader eyebrow="Recent notes" title="Handoffs" action={<MessageSquare size={17} className="text-[#7c5c9e]" aria-hidden="true" />} />
            {comments.length === 0 ? <p className="text-sm text-[#645a6d]">No comments yet.</p> : <ul className="space-y-3">{comments.map(({ comment, author, taskTitle }) => <li key={comment.id} className="text-sm"><p className="font-semibold">{author.name} <span className="font-normal text-[#645a6d]">on {taskTitle}</span></p><p className="mt-0.5 text-xs leading-relaxed text-[#645a6d]">{comment.body}</p></li>)}</ul>}
          </Card>

          <Card className="border-[#d9cdf2] bg-[#f2e9f7]">
            <div className="flex items-center gap-2"><Lock size={15} className="text-[#7c5c9e]" aria-hidden="true" /><p className="text-sm font-bold">Private by default</p></div>
            <p className="mt-1 text-xs leading-relaxed text-[#645a6d]">Build scores are not shown to the team. Only the builder and an authorized reviewer can see a score. A score never removes access.</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}