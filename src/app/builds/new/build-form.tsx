"use client";

import { useActionState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { createBuild, type BuildFormState } from "../actions";

const checks = [
  ["demoWorking", "A working demo or recorded walkthrough is available"],
  ["errorStatesCovered", "Empty, loading, and error states are handled"],
  ["docsComplete", "Setup and usage docs are complete"],
  ["testsPassing", "Tests pass and are linked above"],
  ["lintPassing", "Lint and typecheck pass"],
  ["accessibilityChecked", "Keyboard, screen-reader, and contrast checks done"],
  ["openSource", "The project is open source"],
  ["externalReuse", "Someone outside the team reused or cited it"],
  ["externalAdoption", "It has real adoption beyond the team"],
  ["reproducible", "Another person can run it from the docs"],
] as const;

export function BuildForm({ projectId, projectTitle }: { projectId: string; projectTitle: string }) {
  const [state, action, pending] = useActionState<BuildFormState, FormData>(createBuild, {});
  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="projectId" value={projectId} />
      {state.error ? <div role="alert" className="flex gap-2 rounded-lg border border-[#efbaba] bg-[#ffe9e9] p-3 text-sm text-[#7c2727]"><AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{state.error}</div> : null}

      <section className="card p-5 md:p-6">
        <p className="eyebrow mb-1">1. The thing</p><h2 className="text-xl font-bold">What did you build?</h2><p className="mb-4 mt-1 text-sm text-[#645a6d]">For {projectTitle}. Write for a peer who has not seen your screen.</p>
        <div className="space-y-4">
          <Field label="Build name" htmlFor="title"><Input id="title" name="title" required minLength={8} maxLength={140} placeholder="StudyBuddy v0.3 — private weekly check-in" /></Field>
          <Field label="Short description" htmlFor="summary" hint="30–600 characters"><Textarea id="summary" name="summary" required minLength={30} maxLength={600} placeholder="What works today, in one clear paragraph." /></Field>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Category" htmlFor="category"><select id="category" name="category" className="h-11 w-full rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-3 text-sm" defaultValue="education">{["education", "health", "civic", "climate", "creative", "other"].map((item) => <option key={item} value={item}>{item}</option>)}</select></Field><Field label="Skills used" htmlFor="skills" hint="Comma-separated"><Input id="skills" name="skills" required placeholder="React, PostgreSQL, accessibility" /></Field></div>
          <div className="grid gap-4 sm:grid-cols-3"><Field label="Repository" htmlFor="repoUrl" optional><Input id="repoUrl" name="repoUrl" type="url" placeholder="https://github.com/..." /></Field><Field label="Working demo" htmlFor="demoUrl" optional><Input id="demoUrl" name="demoUrl" type="url" placeholder="https://..." /></Field><Field label="Docs" htmlFor="docsUrl" optional><Input id="docsUrl" name="docsUrl" type="url" placeholder="https://..." /></Field></div>
        </div>
      </section>

      <section className="card p-5 md:p-6">
        <p className="eyebrow mb-1">2. The evidence</p><h2 className="text-xl font-bold">Why should this exist?</h2><p className="mb-4 mt-1 text-sm text-[#645a6d]">Specific beats impressive. Numbers and quotes are better than adjectives.</p>
        <div className="space-y-4">
          <Field label="Problem and who has it" htmlFor="problemStatement" hint="80+ characters"><Textarea id="problemStatement" name="problemStatement" required minLength={80} maxLength={2000} placeholder="What did you observe? Who is affected? What do they do today?" /></Field>
          <Field label="Target user" htmlFor="targetUser"><Input id="targetUser" name="targetUser" required minLength={20} maxLength={500} placeholder="Pairs of university students who already study together" /></Field>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="People you talked to" htmlFor="userConversations"><Input id="userConversations" name="userConversations" type="number" min={0} max={500} required defaultValue={0} /></Field><Field label="Success metric" htmlFor="successMetric"><Input id="successMetric" name="successMetric" required minLength={20} maxLength={500} placeholder="4 of 5 pairs complete two weekly check-ins" /></Field></div>
          <Field label="What is meaningfully original?" htmlFor="originalityNote" hint="Not 'we used AI'"><Textarea id="originalityNote" name="originalityNote" required minLength={40} maxLength={1200} placeholder="The specific insight, refusal, or combination that is yours." /></Field>
          <Field label="Prior art and honest comparison" htmlFor="priorArt"><Textarea id="priorArt" name="priorArt" required minLength={20} maxLength={1200} placeholder="What exists already? What did you borrow or reject?" /></Field>
        </div>
      </section>

      <section className="card p-5 md:p-6">
        <p className="eyebrow mb-1">3. The shape</p><h2 className="text-xl font-bold">How complete is it?</h2><p className="mb-4 mt-1 text-sm text-[#645a6d]">Partial is allowed. Say what is real and what is not.</p>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Core features planned" htmlFor="coreFeaturesPlanned"><Input id="coreFeaturesPlanned" name="coreFeaturesPlanned" type="number" min={1} max={100} required defaultValue={3} /></Field><Field label="Core features complete" htmlFor="coreFeaturesComplete"><Input id="coreFeaturesComplete" name="coreFeaturesComplete" type="number" min={0} max={100} required defaultValue={1} /></Field></div>
          <Field label="Known limitations" htmlFor="knownLimitations" hint="Honesty helps, it does not hurt"><Textarea id="knownLimitations" name="knownLimitations" required minLength={20} maxLength={1200} placeholder="What does not work? What have you not tested? What would break at scale?" /></Field>
          <Field label="Accessibility notes" htmlFor="accessibilityNotes" optional><Textarea id="accessibilityNotes" name="accessibilityNotes" maxLength={1200} placeholder="Keyboard, screen reader, contrast, motion, 360px. What did you test and what remains?" /></Field>
          <Field label="Security and privacy notes" htmlFor="securityNotes" optional><Textarea id="securityNotes" name="securityNotes" maxLength={1200} placeholder="Authz checks, secrets, data collected, threat model. No raw vulnerability details in public text." /></Field>
          <fieldset><legend className="mb-2 text-sm font-semibold">Evidence checklist</legend><div className="grid gap-2 sm:grid-cols-2">{checks.map(([name, label]) => <label key={name} className="flex items-start gap-2 rounded-lg border border-[#e2d5e2] bg-[#fffaf5] p-2.5 text-xs leading-relaxed"><input type="checkbox" name={name} className="mt-0.5 accent-[#2e2535]" />{label}</label>)}</div></fieldset>
        </div>
      </section>

      <section className="card p-5 md:p-6">
        <p className="eyebrow mb-1">4. Your part</p><h2 className="text-xl font-bold">What did you personally do?</h2><p className="mb-4 mt-1 text-sm text-[#645a6d]">One specific statement. Add collaborators after submitting.</p>
        <div className="space-y-4">
          <Field label="Your role" htmlFor="contributionRole"><Input id="contributionRole" name="contributionRole" required placeholder="Product and frontend" /></Field>
          <Field label="Contribution statement" htmlFor="contributionStatement" hint="40+ characters"><Textarea id="contributionStatement" name="contributionStatement" required minLength={40} maxLength={1500} placeholder="I ran five interviews, built the check-in flow, and wrote the accessibility notes." /></Field>
        </div>
      </section>

      <section className="card border-[#d9cdf2] bg-[#f2e9f7] p-5 md:p-6">
        <div className="space-y-3">
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="agree" required className="mt-1 accent-[#2e2535]" /><span>I confirm this work is mine or my team&apos;s, the evidence is accurate, and I have permission to share it.</span></label>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="responsible" required className="mt-1 accent-[#2e2535]" /><span>I have considered who could be harmed by this build and documented the risks honestly.</span></label>
          <p className="text-xs leading-relaxed text-[#645a6d]">Submitting triggers automatic, itemized scoring against rubric v1.0.0. The score is private. It cannot suspend, remove, or down-rank you. You can ask for a correction or a human review.</p>
          <Button type="submit" disabled={pending}>{pending ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}{pending ? "Submitting…" : "Submit for scoring"}</Button>
        </div>
      </section>
    </form>
  );
}