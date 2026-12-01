import { afterEach, beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  process.env.BETTER_AUTH_SECRET = "test-secret-at-least-32-characters-long";
});
afterEach(() => {
  delete process.env.BETTER_AUTH_SECRET;
});

describe("GitHub install state", () => {
  it("round-trips a signed state", async () => {
    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-32-characters-long";
    const { createState, decodeState, encodeState } = await import("@/lib/github-app");
    const payload = createState("build-1", "user-1");
    expect(decodeState(encodeState(payload))).toEqual(payload);
  });

  it("rejects a tampered state", async () => {
    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-32-characters-long";
    const { createState, decodeState, encodeState } = await import("@/lib/github-app");
    const encoded = encodeState(createState("build-1", "user-1"));
    const [body, signature] = encoded.split(".");
    expect(decodeState(body + "." + signature.slice(0, -2) + "aa")).toBeNull();
    expect(decodeState("not-a-state")).toBeNull();
  });

  it("reports no App when credentials are missing", async () => {
    const { githubAppConfigured } = await import("@/lib/github-app");
    expect(githubAppConfigured()).toBe(false);
  });
});
