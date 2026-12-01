import { expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

export async function login(page: Page, email = "lina@novara.dev", password = "novara2026") {
  await page.goto("/login");
  // Wait for React hydration before typing: WebKit can otherwise reset a pre-hydration fill.
  await page.waitForFunction(() => {
    const input = document.querySelector<HTMLInputElement>('input[name="email"]');
    return Boolean(input && Object.keys(input).some((key) => key.startsWith("__reactFiber$")));
  });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
}

export async function accessibility(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(80);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const issues = results.violations.flatMap((violation) => violation.nodes.map((node) => violation.id + " @ " + node.target.join(" ") + ": " + node.failureSummary));
  expect(issues).toEqual([]);
}

export async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}
// Next dev can issue a late HMR reload that interrupts a new navigation. Retry the
// interrupted goto once; production builds do not run this dev-only reload path.
export async function goto(page: Page, url: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await page.goto(url);
    } catch (error) {
      if (!(error instanceof Error) || !error.message.includes("interrupted by another navigation")) throw error;
    }
  }
  return page.goto(url);
}
