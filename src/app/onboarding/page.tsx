import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function OnboardingPage() {
  const current = await requireUser();
  if (current.profile?.onboardingCompletedAt) redirect("/dashboard");
  return (
    <div className="container-page max-w-2xl py-10">
      <div className="mb-6">
        <p className="eyebrow mb-2">Step 2 of 2</p>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Make a small, honest introduction.</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#645a6d]">This is what a potential collaborator sees. No follower counts, no public score. You can change all of it later.</p>
      </div>
      <div className="card p-5 md:p-7">
        <OnboardingForm defaults={{ name: current.user.name, headline: current.profile?.headline, bio: current.profile?.bio, school: current.profile?.school, major: current.profile?.major, skills: current.profile?.skills, goals: current.profile?.goals, availabilityHours: current.profile?.availabilityHours, timezone: current.profile?.timezone }} />
      </div>
    </div>
  );
}