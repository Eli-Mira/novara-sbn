import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

const databaseUrl = process.env.DATABASE_URL ?? "postgresql://postgres:sbn@localhost:55432/sbn";

async function cleanup() {
  if (!/localhost|127\.0\.0\.1/.test(databaseUrl)) throw new Error("Refusing to run GitHub E2E cleanup against a non-local database");
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`delete from github_evidence where repository_id in (select id from github_repository where installation_id in (select id from github_installation where account_login = 'novara-demo'))`);
    await client.query(`delete from github_repository where installation_id in (select id from github_installation where account_login = 'novara-demo')`);
    await client.query(`delete from github_installation where account_login = 'novara-demo'`);
    await client.query(`delete from consent where kind = 'github_evidence' and user_id = (select id from "user" where email = 'lina@novara.dev')`);
  } finally {
    await client.end();
  }
}

test.beforeAll(cleanup);
test.afterAll(cleanup);

test("GitHub evidence needs separate consent and a demo fixture never affects scoring", async ({ page }) => {
  await login(page, "lina@novara.dev");
  await page.goto("/settings/github");
  await expect(page.getByRole("heading", { name: /github evidence/i })).toBeVisible();
  await expect(page.getByText(/evidence consent is required/i)).toBeVisible();
  await page.getByLabel(/i consent to read-only repository metadata/i).check();
  await page.getByRole("button", { name: /record consent/i }).click();
  await expect(page.getByText(/github app is not configured/i).first()).toBeVisible();

  await page.getByRole("button", { name: /use demo fixture/i }).first().click();
  await expect(page.getByText(/demo fixture created/i)).toBeVisible();
  await expect(page.getByText(/novara-demo\/studybuddy/i).first()).toBeVisible();
  await expect(page.getByText(/demo repository\. evidence is excluded from scoring/i).first()).toBeVisible();
  await expect(page.getByText(/excluded from scoring/i).first()).toBeVisible();

  await page.getByRole("button", { name: /disconnect/i }).click();
  await expect(page.getByText(/connection revoked/i)).toBeVisible();
});