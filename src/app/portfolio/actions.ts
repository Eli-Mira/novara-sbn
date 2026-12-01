"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { build, buildContribution, portfolioCase } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";

function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 56) || "build";
}

const createSchema = z.object({
  buildId: z.string().min(1),
  title: z.string().trim().min(8).max(140),
  summary: z.string().trim().min(30).max(400),
  story: z.string().trim().min(80).max(3000),
  criteria: z.array(z.string()).max(6),
  visibility: z.enum(["unlisted", "public", "private"]),
});

export async function createPortfolio(formData: FormData) {
  const current = await requireOnboarded();
  const parsed = createSchema.safeParse({
    buildId: formData.get("buildId"), title: formData.get("title"), summary: formData.get("summary"), story: formData.get("story"),
    criteria: formData.getAll("criteria").map(String), visibility: formData.get("visibility"),
  });
  if (!parsed.success) redirect("/portfolio/new?error=fields");
  const rows = await db.select().from(build).where(and(eq(build.id, parsed.data.buildId), eq(build.submittedBy, current.user.id))).limit(1);
  if (!rows[0]) redirect("/portfolio?error=notfound");
  const slug = slugify(parsed.data.title) + "-" + crypto.randomUUID().slice(0, 4);
  const [created] = await db.insert(portfolioCase).values({
    userId: current.user.id, projectId: rows[0].projectId, buildId: rows[0].id, slug, title: parsed.data.title, summary: parsed.data.summary, story: parsed.data.story,
    visibility: parsed.data.visibility, selectedCriteria: parsed.data.criteria, publishedAt: parsed.data.visibility === "private" ? null : new Date(),
  }).returning();
  await appendAuditEvent({ actorId: current.user.id, action: "portfolio.created", entityType: "portfolio_case", entityId: created.id, after: { visibility: created.visibility, buildId: created.buildId } });
  redirect("/portfolio/" + created.slug + "?created=1");
}

export async function setPortfolioVisibility(portfolioId: string, formData: FormData) {
  const current = await requireOnboarded();
  const visibility = z.enum(["unlisted", "public", "private"]).safeParse(formData.get("visibility"));
  if (!visibility.success) throw new Error("Invalid visibility");
  const rows = await db.select().from(portfolioCase).where(and(eq(portfolioCase.id, portfolioId), eq(portfolioCase.userId, current.user.id))).limit(1);
  if (!rows[0]) throw new Error("Not found");
  await db.update(portfolioCase).set({ visibility: visibility.data, publishedAt: visibility.data === "private" ? rows[0].publishedAt : new Date(), revokedAt: visibility.data === "private" ? new Date() : null, updatedAt: new Date() }).where(eq(portfolioCase.id, portfolioId));
  await appendAuditEvent({ actorId: current.user.id, action: "portfolio.visibility_changed", entityType: "portfolio_case", entityId: portfolioId, before: { visibility: rows[0].visibility }, after: { visibility: visibility.data } });
  revalidatePath("/portfolio");
  revalidatePath("/portfolio/" + rows[0].slug);
}

export async function deletePortfolio(portfolioId: string) {
  const current = await requireOnboarded();
  const rows = await db.select().from(portfolioCase).where(and(eq(portfolioCase.id, portfolioId), eq(portfolioCase.userId, current.user.id))).limit(1);
  if (!rows[0]) throw new Error("Not found");
  await db.delete(portfolioCase).where(eq(portfolioCase.id, portfolioId));
  await appendAuditEvent({ actorId: current.user.id, action: "portfolio.deleted", entityType: "portfolio_case", entityId: portfolioId, before: { title: rows[0].title } });
  redirect("/portfolio");
}
export async function setContributionConsent(contributionId: string, formData: FormData) {
  const current = await requireOnboarded();
  const consent = formData.get("consent") === "on";
  const updated = await db.update(buildContribution).set({ portfolioConsent: consent }).where(and(eq(buildContribution.id, contributionId), eq(buildContribution.userId, current.user.id))).returning({ id: buildContribution.id });
  if (!updated[0]) throw new Error("Contribution not found.");
  await appendAuditEvent({ actorId: current.user.id, action: "portfolio.contribution_consent", entityType: "build_contribution", entityId: contributionId, after: { consent } });
  revalidatePath("/portfolio");
}