import { test, expect } from "@playwright/test";
import { Pool } from "pg";
import { login } from "./helpers";

const databaseUrl = process.env.DATABASE_URL ?? "postgresql://postgres:sbn@localhost:55432/sbn";
const pool = new Pool({ connectionString: databaseUrl });

function keys(value: unknown, found: string[] = []) {
  if (Array.isArray(value)) {
    for (const item of value) keys(item, found);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      found.push(key);
      keys(child, found);
    }
  }
  return found;
}

async function studentId(email: string) {
  const result = await pool.query('select id from "user" where email = $1', [email]);
  if (!result.rows[0]) throw new Error("Seed user missing: " + email);
  return result.rows[0].id as string;
}

test.beforeAll(async () => {
  await pool.query(`update data_request set status = 'cancelled', cancelled_at = now() where kind = 'delete' and status in ('queued', 'running') and user_id = (select id from "user" where email = 'lina@novara.dev')`);
});

test.afterAll(async () => { await pool.end(); });

test("the export is scoped to the signed-in student and is downloadable", async ({ page }) => {
  await login(page);
  const expectedId = await studentId("lina@novara.dev");
  const response = await page.request.get("/api/me/export");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["content-disposition"]).toMatch(/attachment; filename="novara-export-\d{4}-\d{2}-\d{2}\.json"/);
  const body = await response.json();
  expect(body.account.id).toBe(expectedId);
  expect(body.account.email).toBe("lina@novara.dev");
  expect(Array.isArray(body.supportUpdates)).toBe(true);
  expect(Array.isArray(body.notifications)).toBe(true);
  expect(Array.isArray(body.auditEvents)).toBe(true);
  const sensitive = [...new Set(keys(body))].filter((key) => /password|session|secret/i.test(key));
  expect(sensitive).toEqual([]);
});

test("a deletion request waits 30 days, can be cancelled, and does not remove access", async ({ page }) => {
  await login(page);
  await page.goto("/settings");
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: /request deletion/i }).click();
  await expect(page).toHaveURL(/deletion=1/);
  await expect(page.getByText(/deletion scheduled for/i)).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Lina/i);

  await page.goto("/settings");
  await page.getByRole("button", { name: /cancel deletion request/i }).click();
  await expect(page.getByRole("button", { name: /request deletion/i })).toBeVisible();
  await expect(page.getByText(/deletion scheduled for/i)).toHaveCount(0);
});