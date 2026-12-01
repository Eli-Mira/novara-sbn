import { test, expect } from "@playwright/test";
import { Pool } from "pg";
import { accessibility, goto, login } from "./helpers";

const stamp = Date.now().toString(36);
const startEmail = "e2e-" + stamp + "@example.test";
const changedEmail = "e2e-changed-" + stamp + "@example.test";
const password = "correct-horse-2026";
const newPassword = "battery-staple-2026"; // gitleaks:allow - fixed E2E fixture, not a credential

const pool = new Pool({ connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:sbn@localhost:55432/sbn" });
test.afterAll(async () => { await pool.end(); });

function firstLink(value: string) {
  const match = value.match(/https?:\/\/[^"'\s<>]+/);
  return match ? match[0].replace(/&amp;/g, "&") : null;
}

async function latestMailHref(to: string, subject: RegExp) {
  const result = await pool.query('select subject, text, html from email_outbox where "to" = $1 order by created_at desc limit 20', [to]);
  for (const row of result.rows as Array<{ subject: string; text: string; html: string }>) {
    if (!subject.test(row.subject)) continue;
    const href = firstLink(row.text) ?? firstLink(row.html);
    if (href) return href;
  }
  throw new Error("No matching mail for " + to + " / " + subject);
}

async function followLatestMail(page: import("@playwright/test").Page, to: string, subject: RegExp) {
  await goto(page, await latestMailHref(to, subject));
}

test("a new student verifies email, changes it, resets the password, and signs in", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/signup");
  await page.getByLabel("Name").fill("E2E Orbit");
  await page.getByLabel("Email").fill(startEmail);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByLabel(/18 or older/i).check();
  await page.getByLabel(/I agree to the/i).check();
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page.getByText(/check your email/i).first()).toBeVisible();

  await followLatestMail(page, startEmail, /verify/i);
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 30_000 });
  await expect(page.getByLabel("One-line headline")).toBeVisible();
  await page.waitForFunction(() => {
    const input = document.querySelector<HTMLInputElement>('input[name="headline"]');
    return Boolean(input && Object.keys(input).some((key) => key.startsWith("__reactFiber$")));
  });

  await page.getByLabel("One-line headline").fill("E2E builder");
  await page.getByLabel("Short bio").fill("I am a test account that verifies the full account lifecycle in the local demo.");
  await page.getByLabel("School or community").fill("E2E University");
  await page.getByLabel("Skills and interests").fill("testing, accessibility");
  await page.getByLabel(/what do you want from this season/i).fill("I want to verify the account lifecycle end to end.");
  await page.getByLabel(/18 or older/i).last().check();
  await page.getByLabel(/privacy notice/i).check();
  await page.getByRole("button", { name: /enter the network/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: /your account, your terms/i }).first()).toBeVisible();
  await page.getByLabel("New email").fill(changedEmail);
  await page.getByRole("button", { name: /send confirmation/i }).click();
  await expect(page.getByText(/check both inboxes/i)).toBeVisible();

  await followLatestMail(page, startEmail, /confirm your Novara email change/i);
  await followLatestMail(page, changedEmail, /verify/i);
  await page.goto("/settings");
  await expect(page.getByText(changedEmail).first()).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(changedEmail);
  await page.getByRole("button", { name: /send reset link/i }).click();
  await expect(page.getByText(/if that address has an account/i)).toBeVisible();
  await followLatestMail(page, changedEmail, /reset/i);
  await expect(page.getByLabel("New password", { exact: true })).toBeVisible();
  await page.waitForTimeout(700);
  await page.getByLabel("New password", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirm new password").fill(newPassword);
  await page.getByRole("button", { name: /set new password/i }).click();
  await expect(page).toHaveURL(/\/login/);

  await login(page, changedEmail, newPassword);
  await accessibility(page);
});