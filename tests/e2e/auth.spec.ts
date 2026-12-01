import { test, expect } from "@playwright/test";
import { Pool } from "pg";
import { accessibility, goto, login } from "./helpers";

const pool = new Pool({ connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:sbn@localhost:55432/sbn" });
test.afterAll(async () => { await pool.end(); });

test.describe("authentication and authorization", () => {
  test("a student signs in and reaches their private workspace", async ({ page }) => {
    await login(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Lina/i);
    await expect(page.getByText(/private/i).first()).toBeVisible();
    await accessibility(page);
  });

  test("a build is hidden from a signed-in non-member", async ({ page }) => {
    const result = await pool.query('select b.id from build b join "user" u on u.id = b.submitted_by where u.email = $1 limit 1', ["lina@novara.dev"]);
    const buildId = result.rows[0].id as string;
    await login(page, "karim@novara.dev");
    const response = await goto(page, "/builds/" + buildId);
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/StudyBuddy v0.3/i)).toHaveCount(0);
  });

  test("a project member can open the build but does not see the private score", async ({ page }) => {
    const result = await pool.query('select b.id from build b join "user" u on u.id = b.submitted_by where u.email = $1 limit 1', ["lina@novara.dev"]);
    const buildId = result.rows[0].id as string;
    await login(page, "omar@novara.dev");
    await page.goto("/builds/" + buildId);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/StudyBuddy v0.3/i);
    await expect(page.getByText(/the score is private to the builder/i).first()).toBeVisible();
    await expect(page.getByText(/^Total score$/i)).toHaveCount(0);
    await accessibility(page);
  });

  test("an admin reaches the audited retention workflow", async ({ page }) => {
    await login(page, "admin@novara.dev");
    await goto(page, "/admin/retention");
    await expect(page.getByRole("heading", { level: 2, name: /Data requests/i })).toBeVisible();
    await expect(page.getByText(/Retention is a promise/i)).toBeVisible();
    await accessibility(page);
  });

  test("a student cannot open admin pages", async ({ page }) => {
    await login(page, "lina@novara.dev");
    const response = await page.goto("/admin/retention");
    expect(response?.status()).toBe(404);
  });
});