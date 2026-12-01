"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { consent, profile, user } from "@/db/schema";
import { getSession } from "@/lib/session";

export type OnboardingState = { error?: string };

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  headline: z.string().trim().min(8).max(120),
  bio: z.string().trim().min(40).max(600),
  school: z.string().trim().min(2).max(120),
  major: z.string().trim().max(120).optional().default(""),
  skills: z.string().trim().min(2).max(300),
  goals: z.string().trim().min(20).max(500),
  availabilityHours: z.coerce.number().int().min(1).max(40),
  timezone: z.string().trim().min(2).max(60),
  ageConfirmed: z.literal("on"),
  privacyAccepted: z.literal("on"),
});

export async function completeOnboarding(_previous: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const current = await getSession();
  if (!current) redirect("/login?next=/onboarding");

  const parsed = schema.safeParse({
    name: formData.get("name"),
    headline: formData.get("headline"),
    bio: formData.get("bio"),
    school: formData.get("school"),
    major: formData.get("major"),
    skills: formData.get("skills"),
    goals: formData.get("goals"),
    availabilityHours: formData.get("availabilityHours"),
    timezone: formData.get("timezone"),
    ageConfirmed: formData.get("ageConfirmed"),
    privacyAccepted: formData.get("privacyAccepted"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the highlighted fields." };
  }

  const data = parsed.data;
  const skills = data.skills.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 12);
  if (skills.length === 0) return { error: "Add at least one skill or interest." };

  await db.transaction(async (tx) => {
    await tx.update(user).set({ name: data.name, updatedAt: new Date() }).where(eq(user.id, current.user.id));
    await tx.insert(profile).values({
      userId: current.user.id,
      headline: data.headline,
      bio: data.bio,
      school: data.school,
      major: data.major || null,
      skills,
      goals: data.goals,
      availabilityHours: data.availabilityHours,
      timezone: data.timezone,
      ageConfirmedAt: new Date(),
      onboardingCompletedAt: new Date(),
      privacyVersion: "2026-11-30",
    }).onConflictDoUpdate({
      target: profile.userId,
      set: {
        headline: data.headline,
        bio: data.bio,
        school: data.school,
        major: data.major || null,
        skills,
        goals: data.goals,
        availabilityHours: data.availabilityHours,
        timezone: data.timezone,
        ageConfirmedAt: new Date(),
        onboardingCompletedAt: new Date(),
        privacyVersion: "2026-11-30",
        updatedAt: new Date(),
      },
    });
    const existing = await tx.select({ id: consent.id }).from(consent).where(and(eq(consent.userId, current.user.id), eq(consent.kind, "privacy"), eq(consent.policyVersion, "2026-11-30"))).limit(1);
    if (existing.length === 0) {
      await tx.insert(consent).values({ userId: current.user.id, kind: "privacy", policyVersion: "2026-11-30" });
    }
  });

  redirect("/dashboard?welcome=1");
}
