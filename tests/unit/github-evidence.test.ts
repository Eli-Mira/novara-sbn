import { describe, expect, it } from "vitest";
import { authoredPullEvidence, type AuthoredPull } from "@/lib/github-app";

function pull(id: number, login: string | undefined): AuthoredPull {
  return { id, number: id, title: "Change " + id, html_url: "https://github.com/acme/repo/pull/" + id, updated_at: "2026-01-01T00:00:00Z", merged_at: null, user: login ? { login } : undefined };
}

describe("GitHub evidence", () => {
  it("keeps only pull requests authored by the connected login", () => {
    const records = authoredPullEvidence([pull(1, "Mira"), pull(2, "someone-else"), pull(3, undefined)], "mira");
    expect(records).toHaveLength(1);
    expect(records[0].externalId).toBe("1");
    expect(records[0].metadata).toMatchObject({ author: "Mira", authorshipVerified: true, demo: false });
  });

  it("returns nothing for an empty login", () => {
    expect(authoredPullEvidence([pull(1, "mira")], "  ")).toEqual([]);
  });

  it("caps evidence at twenty pull requests", () => {
    const many = Array.from({ length: 25 }, (_, index) => pull(index + 1, "mira"));
    expect(authoredPullEvidence(many, "mira")).toHaveLength(20);
  });
});
