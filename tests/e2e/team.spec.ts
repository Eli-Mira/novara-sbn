import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

const databaseUrl = process.env.DATABASE_URL ?? "postgresql://postgres:sbn@localhost:55432/sbn";
const note = "I can help with accessible React components, short user interviews, and a calm review pass. I would like to learn how you keep clinical handoffs private.";

async function cleanup() {
  if (!/localhost|127\.0\.0\.1/.test(databaseUrl)) throw new Error("Refusing to run team E2E cleanup against a non-local database");
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`delete from project_application where idea_id = (select id from project_idea where slug = 'orbit-handoff') and applicant_id in (select id from "user" where email in ('lina@novara.dev','nour@novara.dev'))`);
    await client.query(`delete from project_member where project_id = (select id from project where slug = 'orbit-handoff') and user_id in (select id from "user" where email in ('lina@novara.dev','nour@novara.dev'))`);
    await client.query(`delete from notification where title in ('You joined Orbit Handoff — offline clinic notes','A note about your application') and user_id in (select id from "user" where email in ('lina@novara.dev','nour@novara.dev'))`);
  } finally {
    await client.end();
  }
}

test.beforeAll(cleanup);
test.afterAll(cleanup);

test("a lead accepts one application and declines another with a human note", async ({ browser }) => {
  const lina = await browser.newContext();
  const linaPage = await lina.newPage();
  await login(linaPage, "lina@novara.dev");
  await linaPage.goto("/ideas/orbit-handoff");
  await linaPage.getByLabel(/your note/i).fill(note);
  await linaPage.getByRole("button", { name: /send to the studio/i }).click();
  await expect(linaPage.getByText(/your note is with the studio|waiting for a person/i).first()).toBeVisible();
  await lina.close();

  const nour = await browser.newContext();
  const nourPage = await nour.newPage();
  await login(nourPage, "nour@novara.dev");
  await nourPage.goto("/ideas/orbit-handoff");
  await nourPage.getByLabel(/your note/i).fill(note.replace("accessible React components", "support writing and research"));
  await nourPage.getByRole("button", { name: /send to the studio/i }).click();
  await expect(nourPage.getByText(/your note is with the studio|waiting for a person/i).first()).toBeVisible();
  await nour.close();

  const owner = await browser.newContext();
  const ownerPage = await owner.newPage();
  await login(ownerPage, "youssef@novara.dev");
  await ownerPage.goto("/ideas/orbit-handoff");
  await expect(ownerPage.getByText(/2 pending/i)).toBeVisible();

  const linaRow = ownerPage.locator("li").filter({ hasText: "Lina Farah" }).first();
  await linaRow.getByRole("button", { name: /^accept$/i }).click();
  await expect(ownerPage.getByText(/the project now has a new member/i)).toBeVisible();

  const nourRow = ownerPage.locator("li").filter({ hasText: "Nour Saad" }).first();
  await nourRow.getByRole("button", { name: /^decline$/i }).click();
  await expect(ownerPage.getByText(/declined with a kind note/i)).toBeVisible();
  await owner.close();

  const linaAgain = await browser.newContext();
  const linaAgainPage = await linaAgain.newPage();
  await login(linaAgainPage, "lina@novara.dev");
  await linaAgainPage.goto("/ideas/orbit-handoff");
  await expect(linaAgainPage.getByRole("link", { name: /open the project/i })).toBeVisible();
  await linaAgain.close();

  const nourAgain = await browser.newContext();
  const nourAgainPage = await nourAgain.newPage();
  await login(nourAgainPage, "nour@novara.dev");
  await nourAgainPage.goto("/notifications");
  await expect(nourAgainPage.getByText(/was not the right fit this time/i).first()).toBeVisible();
  await nourAgain.close();
});