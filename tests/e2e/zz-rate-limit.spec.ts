import { test, expect } from "@playwright/test";

test("repeated sign-in failures are rate limited", async ({ request, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  let limited = false;
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const response = await request.post("/api/auth/sign-in/email", {
      headers: { origin, "x-forwarded-for": "198.51.100.77", "x-real-ip": "198.51.100.77" },
      data: { email: "rate-limit@example.test", password: "wrong-password-2026" }
    });
    if (response.status() === 429) { limited = true; break; }
  }
  expect(limited).toBe(true);
});