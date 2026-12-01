import { test, expect } from "@playwright/test";
import { accessibility, noHorizontalOverflow } from "./helpers";

test.describe("public trust and discovery", () => {
  test("landing page is usable, accessible, and has no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/find your people/i);
    await expect(page.getByText(/No score removes you/i).first()).toBeVisible();
    await noHorizontalOverflow(page);
    await accessibility(page);
    expect(errors).toEqual([]);
  });

  test("privacy notice explains evidence, retention, and no punitive automation", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/privacy/i);
    await expect(page.getByText(/24 months/i).first()).toBeVisible();
    await expect(page.getByText(/never suspend|not suspend|no score/i).first()).toBeVisible();
    await accessibility(page);
  });

  test("an unlisted portfolio is reachable by its private link and clearly labelled", async ({ page }) => {
    await page.goto("/portfolio/lina-studybuddy");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/StudyBuddy/i);
    await expect(page.getByText(/unlisted/i).first()).toBeVisible();
    await expect(page.getByText(/private by default/i).first()).toBeVisible();
    await noHorizontalOverflow(page);
    await accessibility(page);
  });

  test("idea brief lets a student apply without exposing owner controls", async ({ page }) => {
    await page.goto("/ideas/orbit-handoff");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Orbit Handoff/i);
    await expect(page.getByRole("link", { name: /sign in to apply/i })).toBeVisible();
    await expect(page.getByText(/^Applications$/i)).toHaveCount(0);
    await accessibility(page);
  });
});