import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { AlertTriangle, ArrowLeft, CheckCircle2, Download, ExternalLink, FileText, Github, Lock, MessageSquare, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { db } from "@/db";
import { attestation, build, buildArtifact, buildContribution, evidenceItem, project, scoreAppeal, studio, user } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";
import { resolveEvidenceAccess } from "@/lib/evidence-access";
import { getActiveRubric, getLatestScore } from "@/lib/scoring-service";
import { Avatar, Badge, Card, CardHeader, Progress } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { formatDate, scoreTone } from "@/lib/utils";
import { addAttestation, addContribution, addEvidence, requestAppeal, rescoreBuild, uploadArtifact } from "../actions";

export const metadata: Metadata = { title: "Build" };

const kindLabels: Record<string, string> = { interview: "Interview", observation: "Observation", "test-report": "Test report", "accessibility-report": "Accessibility report", "security-review": "Security review", decision: "Decision record", documentation: "Documentation", usage: "Usage evidence", other: "Other" };

export default async function BuildPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ submitted?: string }> }) {
  const current = await requireOnboarded();
  const { id } = await params;
  const flags = await searchParams;
  const rows = await db.select({ build, project, studio, submitter: user }).from(build).innerJoin(project, eq(build.projectId, project.id)).innerJoin(studio, eq(project.studioId, studio.id)).innerJoin(user, eq(build.submittedBy, user.id)).where(eq(build.id, id)).limit(1);
  const row = rows[0];
  if (!row) notFound();
  const access = await resolveEvidenceAccess(current, id);
  if (!access) notFound();
  const isOwner = row.build.submittedBy === current.user.id;
  const canCorrect = access.mode !== "member" && current.capabilities.includes("score.correct");
  if (access.mode !== "member") {
    await appendAuditEvent({ actorId: current.user.id, action: "private_evidence.viewed", entityType: "build", entityId: id, reason: access.mode === "support_case" ? "Open support case " + access.referenceId : "Open appeal " + access.referenceId, after: { scope: access.mode, referenceId: access.referenceId } });
  }

  const [contributions, evidence, artifacts, score, attestations, appeals, rubric] = await Promise.all([
    db.select({ contribution: buildContribution, user }).from(buildContribution).innerJoin(user, eq(buildContribution.userId, user.id)).where(eq(buildContribution.buildId, id)),
    db.select().from(evidenceItem).where(eq(evidenceItem.buildId, id)),
    db.select().from(buildArtifact).where(eq(buildArtifact.buildId, id)),
    getLatestScore(id),
    db.select().from(attestation).where(eq(attestation.buildId, id)),
    db.select().from(scoreAppeal).where(eq(scoreAppeal.userId, current.user.id)).orderBy(desc(scoreAppeal.createdAt)).limit(5),
    getActiveRubric(),
  ]);
  const myAppeal = score ? appeals.find((item) => item.scoreEventId === score.event.id && ["open", "under_review"].includes(item.status)) : null;
  const canViewScore = isOwner || access.mode !== "member";
  const criteriaTitle = new Map<string, string>(rubric.criteria.map((item) => [item.code, item.title]));
  const attestationByCode = new Map<string, (typeof attestations)[number]>(attestations.map((item) => [item.criterionCode, item]));

  return (
    <div className="container-page max-w-6xl py-8 md:py-10">
      <Link href={"/projects/" + row.project.id} className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7c5c9e]"><ArrowLeft size={15} aria-hidden="true" /> Back to {row.project.title}</Link>
      {access.mode !== "member" ? <div role="status" className="mb-5 rounded-xl border border-[#efd6b4] bg-[#fff4e3] p-3 text-sm text-[#8a5a2b]"><strong>Case-scoped access.</strong> This view is limited to {access.mode === "support_case" ? "open support case" : "open review"} access and is recorded in the audit log.</div> : null}
      {flags.submitted ? <div role="status" className="mb-5 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-4 text-sm text-[#27603b]"><strong>Submitted.</strong> The score below is automatic and private. It is a starting point for a conversation, not a verdict.</div> : null}

      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <div className="mb-2 flex flex-wrap gap-1.5"><Badge tone="info">{row.build.category}</Badge><Badge>{row.build.status}</Badge><span className="pill">{row.studio.name}</span></div>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{row.build.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#645a6d]">{row.build.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#645a6d]"><span className="inline-flex items-center gap-2"><Avatar name={row.submitter.name} size={24} />{row.submitter.name}</span><span>· {formatDate(row.build.submittedAt)}</span>{row.build.repoUrl ? <a href={row.build.repoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#7c5c9e]"><Github size={13} aria-hidden="true" />Repository <ExternalLink size={11} aria-hidden="true" /></a> : null}{row.build.demoUrl ? <a href={row.build.demoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#7c5c9e]">Demo <ExternalLink size={11} aria-hidden="true" /></a> : null}{row.build.docsUrl ? <a href={row.build.docsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#7c5c9e]">Docs <ExternalLink size={11} aria-hidden="true" /></a> : null}</div>
        </div>
        {isOwner ? <div className="flex flex-wrap gap-2"><form action={rescoreBuild.bind(null, id)}><Button type="submit" variant="outline" size="sm"><Sparkles size={14} aria-hidden="true" /> Re-score</Button></form><ButtonLink href={"/portfolio/new?build=" + id} variant="secondary" size="sm">Make a portfolio</ButtonLink></div> : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
        <div className="space-y-6">
          {canViewScore && score ? (
            <Card className="border-[#d9cdf2]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="eyebrow mb-1">Private score</p><div className="flex flex-wrap items-baseline gap-2"><span className="text-5xl font-bold tracking-tight">{score.event.totalPoints}</span><span className="text-lg text-[#645a6d]">/ {rubric.version.baseMax + rubric.version.bonusMax}</span><span className={"pill " + scoreTone(score.event.totalPoints)}>{score.event.status.replace("_", " ")}</span></div><p className="mt-1 text-xs text-[#645a6d]">Base {score.event.basePoints} + bonus {score.event.bonusPoints} · {score.event.confidence} confidence · rubric v{rubric.version.version}</p></div>
                <div className="text-right text-xs text-[#645a6d]"><Lock size={14} className="ml-auto mb-1" aria-hidden="true" />Visible to you and reviewers only</div>
              </div>
              {score.event.eventType === "correction" ? <div className="mt-4 rounded-lg border border-[#d9cdf2] bg-[#f7f0fb] p-3"><p className="text-xs font-semibold text-[#4d3870]">Human correction appended</p><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">{score.event.reason ?? "A reviewer corrected this score."} The original event remains in the audit history.</p></div> : null}
              <div className="mt-5 space-y-3">
                {score.items.map((item) => (
                  <details key={item.id} className="rounded-lg border border-[#e2d5e2] bg-[#fffaf5] p-3">
                    <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold">{criteriaTitle.get(item.code) ?? item.code}</span><span className="text-sm font-bold">{item.points}/{item.maxPoints}</span></summary>
                    <div className="mt-2"><Progress value={(item.points / item.maxPoints) * 100} label={"Level " + item.level + " · " + item.judgment} /><p className="mt-2 text-xs leading-relaxed text-[#645a6d]">{item.rationale}</p>{item.evidenceRefsJson.length ? <p className="mt-1 text-[11px] text-[#7c5c9e]">{item.evidenceRefsJson.length} evidence reference(s)</p> : null}</div>
                  </details>
                ))}
              </div>
              {score.event.flagsJson.length ? <div className="mt-4 rounded-lg border border-[#efd6b4] bg-[#fff4e3] p-3"><p className="flex items-center gap-1.5 text-sm font-semibold text-[#8a5a2b]"><AlertTriangle size={15} aria-hidden="true" />Improvement notes</p><ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[#6d512f]">{score.event.flagsJson.map((flag) => <li key={flag.code}>{flag.message}</li>)}</ul></div> : null}
              <p className="mt-4 text-xs leading-relaxed text-[#645a6d]">This score cannot suspend, remove, or publicly rank you. If an item looks wrong, ask for a correction. Corrections are audited and never automatic.</p>
              {isOwner && !myAppeal ? <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-[#7c5c9e]">Ask for a human review</summary><form action={requestAppeal.bind(null, id)} className="mt-2 space-y-2"><Textarea name="statement" required minLength={40} maxLength={2000} placeholder="Which criterion or evidence should a person look at, and why?" aria-label="Appeal statement" /><Button type="submit" size="sm" variant="outline">Open a review request</Button></form></details> : null}
              {myAppeal ? <p className="mt-3 text-xs font-semibold text-[#8a5a2b]">A review is {myAppeal.status.replace("_", " ")}. No automatic change.</p> : null}
            </Card>
          ) : (
            <Card className="border-[#d9cdf2] bg-[#f2e9f7]"><div className="flex items-center gap-2"><Lock size={17} className="text-[#7c5c9e]" aria-hidden="true" /><h2 className="font-bold">The score is private to the builder</h2></div><p className="mt-1 text-sm leading-relaxed text-[#645a6d]">Team members can read the work and evidence, but not the score. Team aggregate scores are opt-in and not enabled for this build.</p></Card>
          )}

          <Card>
            <CardHeader eyebrow="The brief" title="Problem, user, and evidence" />
            <dl className="space-y-4 text-sm">
              <div><dt className="font-semibold">Problem</dt><dd className="mt-1 whitespace-pre-line leading-relaxed text-[#645a6d]">{row.build.problemStatement}</dd></div>
              <div><dt className="font-semibold">Target user</dt><dd className="mt-1 leading-relaxed text-[#645a6d]">{row.build.targetUser}</dd></div>
              <div><dt className="font-semibold">Success metric</dt><dd className="mt-1 leading-relaxed text-[#645a6d]">{row.build.successMetric}</dd></div>
              <div><dt className="font-semibold">Originality</dt><dd className="mt-1 whitespace-pre-line leading-relaxed text-[#645a6d]">{row.build.originalityNote}</dd></div>
              <div><dt className="font-semibold">Prior art</dt><dd className="mt-1 whitespace-pre-line leading-relaxed text-[#645a6d]">{row.build.priorArt}</dd></div>
              <div><dt className="font-semibold">Known limitations</dt><dd className="mt-1 whitespace-pre-line leading-relaxed text-[#645a6d]">{row.build.knownLimitations}</dd></div>
              {row.build.accessibilityNotes ? <div><dt className="font-semibold">Accessibility</dt><dd className="mt-1 whitespace-pre-line leading-relaxed text-[#645a6d]">{row.build.accessibilityNotes}</dd></div> : null}
              {row.build.securityNotes ? <div><dt className="font-semibold">Security and privacy</dt><dd className="mt-1 whitespace-pre-line leading-relaxed text-[#645a6d]">{row.build.securityNotes}</dd></div> : null}
            </dl>
          </Card>

          <Card>
            <CardHeader eyebrow="Who did what" title="Contributions" action={<MessageSquare size={17} className="text-[#7c5c9e]" aria-hidden="true" />} />
            <div className="space-y-3">{contributions.map(({ contribution, user: person }) => <div key={contribution.id} className="rounded-xl border border-[#e2d5e2] p-3.5"><div className="flex items-center gap-2"><Avatar name={person.name} size={26} /><p className="text-sm font-semibold">{person.name}</p><span className="pill">{contribution.role}</span></div><p className="mt-2 text-xs leading-relaxed text-[#645a6d]">{contribution.statement}</p></div>)}</div>
            {isOwner ? <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-[#7c5c9e]">Add a collaborator&apos;s contribution</summary><form action={addContribution.bind(null, id)} className="mt-2 space-y-2"><Input name="email" type="email" required placeholder="Collaborator email" aria-label="Collaborator email" /><Input name="role" required placeholder="Their role" aria-label="Collaborator role" /><Textarea name="statement" required minLength={40} placeholder="What did they specifically do?" aria-label="Collaborator statement" /><Button type="submit" size="sm" variant="outline">Add</Button></form></details> : null}
          </Card>

          <Card>
            <CardHeader eyebrow="Receipts" title="Evidence" action={<FileText size={17} className="text-[#7c5c9e]" aria-hidden="true" />} />
            {evidence.length === 0 ? <p className="text-sm text-[#645a6d]">No evidence yet. A link to a test run or a short interview note is enough to start.</p> : <ul className="space-y-2">{evidence.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[#e2d5e2] p-3"><div><p className="text-sm font-semibold">{item.label}</p><p className="text-[11px] text-[#645a6d]">{kindLabels[item.kind] ?? item.kind} · {item.source}</p></div>{item.url ? <a href={item.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#7c5c9e]">Open</a> : null}</li>)}</ul>}
            {isOwner ? <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-[#7c5c9e]">Add evidence</summary><form action={addEvidence.bind(null, id)} className="mt-2 space-y-2"><div className="grid gap-2 sm:grid-cols-2"><select name="kind" className="h-10 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-sm" aria-label="Evidence kind">{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><select name="source" className="h-10 rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-sm" aria-label="Evidence source"><option value="peer">Peer</option><option value="artifact">Artifact</option><option value="github">GitHub</option><option value="external">External</option></select></div><Input name="label" required placeholder="What does this show?" aria-label="Evidence label" /><Input name="url" type="url" placeholder="Link (optional)" aria-label="Evidence link" /><Button type="submit" size="sm" variant="outline">Add evidence</Button></form></details> : null}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader eyebrow="Artifacts" title="Files" action={<Upload size={17} className="text-[#7c5c9e]" aria-hidden="true" />} />
            {artifacts.length === 0 ? <p className="text-sm text-[#645a6d]">No screenshots or documents yet.</p> : <ul className="space-y-2">{artifacts.map((item) => <li key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#e2d5e2] p-2.5"><div className="min-w-0"><p className="truncate text-xs font-semibold">{item.filename}</p><p className="text-[11px] text-[#645a6d]">{(item.byteSize / 1024).toFixed(0)} KB</p></div><a href={"/api/artifacts/" + item.id} className="inline-flex items-center gap-1 text-xs font-semibold text-[#7c5c9e]"><Download size={13} aria-hidden="true" />Open</a></li>)}</ul>}
            {isOwner ? <form action={uploadArtifact.bind(null, id)} className="mt-3 space-y-2"><label htmlFor="file" className="text-xs font-semibold">Add a screenshot, PDF, or text note (8 MB max)</label><input id="file" name="file" type="file" required accept="image/png,image/jpeg,image/webp,application/pdf,text/plain,text/markdown" className="block w-full text-xs" /><Button type="submit" size="sm" variant="outline">Upload</Button></form> : null}
          </Card>

          <Card>
            <CardHeader eyebrow="Checklist" title="What is real" />
            <ul className="space-y-2 text-sm">{[
              ["Working demo", row.build.demoWorking], ["Error states", row.build.errorStatesCovered], ["Docs complete", row.build.docsComplete], ["Tests passing", row.build.testsPassing], ["Lint passing", row.build.lintPassing], ["Accessibility checked", row.build.accessibilityChecked], ["Responsible review", row.build.responsibleChecked], ["Reproducible", row.build.reproducible],
            ].map(([label, value]) => <li key={String(label)} className="flex items-center justify-between gap-2"><span className="text-[#645a6d]">{label}</span>{value ? <CheckCircle2 size={15} className="text-[#27603b]" aria-label="yes" /> : <span className="text-xs text-[#a99bb3]">not yet</span>}</li>)}</ul>
          </Card>

          {attestations.length ? <Card><CardHeader eyebrow="Human review" title="Attestations" /><ul className="space-y-2 text-xs">{attestations.map((item) => <li key={item.id} className="rounded-lg border border-[#e2d5e2] p-2.5"><p className="font-semibold">{criteriaTitle.get(item.criterionCode) ?? item.criterionCode} · level {item.level}</p><p className="mt-1 leading-relaxed text-[#645a6d]">{item.rationale}</p></li>)}</ul></Card> : null}

          {canCorrect ? (
            <Card className="border-[#d9cdf2] bg-[#f2e9f7]">
              <CardHeader eyebrow="Reviewer" title="Add an attestation" />
              <p className="mb-2 text-xs leading-relaxed text-[#645a6d]">Only originality and verified difficulty rely on human judgment. Record a level and a reason; the score is recalculated automatically.</p>
              <form action={addAttestation.bind(null, id)} className="space-y-2">
                <select name="code" className="h-10 w-full rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-sm" aria-label="Criterion">{rubric.criteria.map((item) => <option key={item.code} value={item.code}>{item.title}{attestationByCode.has(item.code) ? " (edit)" : ""}</option>)}</select>
                <select name="level" defaultValue="3" className="h-10 w-full rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-2 text-sm" aria-label="Level">{[0,1,2,3,4].map((level) => <option key={level} value={level}>Level {level}</option>)}</select>
                <Textarea name="rationale" required minLength={40} maxLength={1200} placeholder="Why this level? Reference specific evidence." aria-label="Attestation rationale" />
                <Button type="submit" size="sm">Record and re-score</Button>
              </form>
              <p className="mt-2 text-[11px] text-[#645a6d]">Audited as {current.user.name}. Conflicts must be declared in the rationale.</p>
            </Card>
          ) : null}

          <Card className="border-[#cfe3d6] bg-[#f2f8f3]"><ShieldCheck size={18} className="mb-2 text-[#27603b]" aria-hidden="true" /><p className="text-sm font-bold">Your rights</p><p className="mt-1 text-xs leading-relaxed text-[#4c6153]">You can correct the record, export your data, or ask for a human review. A score never removes your access.</p><Link href="/support/new" className="mt-2 inline-flex text-xs font-semibold text-[#27603b] underline">Talk to a person</Link></Card>
        </aside>
      </div>
    </div>
  );
}