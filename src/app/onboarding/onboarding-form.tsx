"use client";

import { useActionState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { completeOnboarding, type OnboardingState } from "./actions";

export function OnboardingForm({ defaults }: { defaults: { name: string; headline?: string | null; bio?: string | null; school?: string | null; major?: string | null; skills?: string[] | null; goals?: string | null; availabilityHours?: number | null; timezone?: string | null } }) {
  const [state, action, pending] = useActionState<OnboardingState, FormData>(completeOnboarding, {});
  return (
    <form action={action} className="space-y-5">
      {state.error ? <div role="alert" className="flex gap-2 rounded-lg border border-[#efbaba] bg-[#ffe9e9] p-3 text-sm text-[#7c2727]"><AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{state.error}</div> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="name"><Input id="name" name="name" autoComplete="name" required defaultValue={defaults.name} /></Field>
        <Field label="One-line headline" htmlFor="headline" hint="What you make"><Input id="headline" name="headline" required defaultValue={defaults.headline ?? ""} placeholder="Frontend, design systems, tiny animations" /></Field>
      </div>
      <Field label="Short bio" htmlFor="bio" hint="40–600 characters"><Textarea id="bio" name="bio" required defaultValue={defaults.bio ?? ""} placeholder="What you are learning, what you like building, and how you like to collaborate." /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="School or community" htmlFor="school"><Input id="school" name="school" required defaultValue={defaults.school ?? ""} /></Field>
        <Field label="Major or focus" htmlFor="major" optional><Input id="major" name="major" defaultValue={defaults.major ?? ""} /></Field>
      </div>
      <Field label="Skills and interests" htmlFor="skills" hint="Comma-separated, up to 12"><Input id="skills" name="skills" required defaultValue={(defaults.skills ?? []).join(", ")} placeholder="React, user research, accessibility" /></Field>
      <Field label="What do you want from this season?" htmlFor="goals" hint="20+ characters"><Textarea id="goals" name="goals" required defaultValue={defaults.goals ?? ""} placeholder="I want to ship a small tool with one collaborator and learn how to run a user interview." /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Hours available each week" htmlFor="availabilityHours"><Input id="availabilityHours" name="availabilityHours" type="number" min={1} max={40} required defaultValue={defaults.availabilityHours ?? 5} /></Field>
        <Field label="Timezone" htmlFor="timezone"><Input id="timezone" name="timezone" required defaultValue={defaults.timezone ?? "Asia/Beirut"} placeholder="Asia/Beirut" /></Field>
      </div>
      <div className="space-y-2 rounded-xl border border-[#e2d5e2] bg-[#fffaf5] p-4">
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="ageConfirmed" required className="mt-1 accent-[#2e2535]" /><span>I confirm I am 18 or older. This pilot is for adults.</span></label>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="privacyAccepted" required className="mt-1 accent-[#2e2535]" /><span>I have read the <a href="/privacy" className="underline">privacy notice</a> and understand that scores are private by default and cannot be used to remove me.</span></label>
      </div>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}{pending ? "Saving…" : "Enter the network"}</Button>
    </form>
  );
}
