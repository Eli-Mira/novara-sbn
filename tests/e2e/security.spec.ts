import { test, expect } from "@playwright/test";
import { Pool } from "pg";
import { unlink } from "node:fs/promises";
import { join } from "node:path";
import { login } from "./helpers";

const databaseUrl = process.env.DATABASE_URL ?? "postgresql://postgres:sbn@localhost:55432/sbn";
const pool = new Pool({ connectionString: databaseUrl });
const stamp = Date.now().toString(36);
const artifactName = "artifact-" + stamp + ".txt";
const capabilityArtifactName = "capability-artifact-" + stamp + ".txt";
const supportSummary = "Authorization check " + stamp + ": a private support note must stay with its owner and support.";

async function buildIdFor(email: string) {
  const result = await pool.query('select b.id from build b join "user" u on u.id = b.submitted_by where u.email = $1 limit 1', [email]);
  if (!result.rows[0]) throw new Error("Seed build missing for " + email);
  return result.rows[0].id as string;
}

test.afterAll(async () => {
  const rows = await pool.query("select id, storage_key from build_artifact where filename = any($1)", [[artifactName, capabilityArtifactName]]);
  for (const row of rows.rows) {
    await pool.query("delete from build_artifact where id = $1", [row.id]);
    await unlink(join(process.cwd(), ".data", "uploads", row.storage_key)).catch(() => undefined);
  }
  await pool.query("delete from support_case where summary = $1", [supportSummary]);
  await pool.end();
});

test("an unauthenticated visitor is sent to sign in, not shown private data", async ({ page }) => {
  const response = await page.goto("/settings");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/login\?next=%2Fsettings/);
  await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  await expect(page.getByText(/novara2026/i)).toHaveCount(0);
});

test("an unsafe API request from another origin is rejected", async ({ request }) => {
  const response = await request.post("/api/auth/sign-in/email", {
    headers: { origin: "https://attacker.example" },
    data: { email: "lina@novara.dev", password: "novara2026" }
  });
  expect(response.status()).toBe(403);
});

test("an artifact belongs to its build and is not readable by another student", async ({ page, browser, request }) => {
  const buildId = await buildIdFor("lina@novara.dev");
  await login(page);
  await page.goto("/builds/" + buildId);
  await page.locator("#file").setInputFiles({ name: artifactName, mimeType: "text/plain", buffer: Buffer.from("private evidence for the artifact authorization test") });
  await page.getByRole("button", { name: /^upload$/i }).click();
  const row = page.locator("li").filter({ hasText: artifactName }).first();
  await expect(row).toBeVisible();
  const href = await row.getByRole("link", { name: /open/i }).getAttribute("href");
  expect(href).toMatch(/^\/api\/artifacts\/[0-9a-f-]+$/);

  const anonymous = await request.get(href!);
  expect(anonymous.status()).toBe(401);

  const stranger = await browser.newContext();
  const strangerPage = await stranger.newPage();
  await login(strangerPage, "karim@novara.dev");
  const denied = await strangerPage.goto(href!);
  expect(denied?.status()).toBe(404);
  await stranger.close();
});

test("a support capability alone cannot open private evidence", async ({ page, browser }) => {
  const buildId = await buildIdFor("lina@novara.dev");
  await login(page);
  await page.goto("/builds/" + buildId);
  await page.locator("#file").setInputFiles({ name: capabilityArtifactName, mimeType: "text/plain", buffer: Buffer.from("capability alone must not open this") });
  await page.getByRole("button", { name: /^upload$/i }).click();
  const row = page.locator("li").filter({ hasText: capabilityArtifactName }).first();
  await expect(row).toBeVisible();
  const href = await row.getByRole("link", { name: /open/i }).getAttribute("href");
  expect(href).toMatch(/^\/api\/artifacts\/[0-9a-f-]+$/);

  const reviewer = await browser.newContext();
  const reviewerPage = await reviewer.newPage();
  await login(reviewerPage, "admin@novara.dev");
  const denied = await reviewerPage.goto(href!);
  expect(denied?.status()).toBe(404);
  await reviewer.close();
});

test("a support note is visible to its owner and support, not to another student", async ({ page, browser }) => {
  await login(page);
  await page.goto("/support/new");
  await page.getByLabel("Kind of note").selectOption("accessibility");
  await page.getByLabel("What happened?").fill(supportSummary);
  await page.getByRole("button", { name: /send to support/i }).click();
  await expect(page).toHaveURL(/\/support\/[0-9a-f-]{36}/);
  const caseUrl = new URL(page.url()).pathname;
  await expect(page.getByRole("heading", { level: 1 })).toContainText(supportSummary);

  const stranger = await browser.newContext();
  const strangerPage = await stranger.newPage();
  await login(strangerPage, "karim@novara.dev");
  const denied = await strangerPage.goto(caseUrl);
  expect(denied?.status()).toBe(404);
  const deniedAdmin = await strangerPage.request.get("/admin" + caseUrl);
  expect(deniedAdmin.status()).toBe(404);
  await stranger.close();

  const admin = await browser.newContext();
  const adminPage = await admin.newPage();
  await login(adminPage, "admin@novara.dev");
  await adminPage.goto(caseUrl);
  await expect(adminPage.getByRole("heading", { level: 1 })).toContainText(supportSummary);
  await admin.close();
});