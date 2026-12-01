import { describe, expect, it } from "vitest";
import { CRITERIA, type Criterion } from "@/lib/rubric";
import { hashSnapshot, scoreBuild, type ScoringInput } from "@/lib/scoring";

function input(overrides: Partial<ScoringInput["build"]> = {}, extra: Partial<ScoringInput> = {}): ScoringInput {
  return {
    build: {
      id: "b1", title: "Study buddy", summary: "A calmer study planner for commuters.", category: "education",
      repoUrl: "https://github.com/example/study-buddy", demoUrl: "https://example.com/demo", docsUrl: "https://example.com/docs",
      problemStatement: "Students who commute lose the thread between lectures and practice.", targetUser: "Commuting undergraduates",
      userConversations: 5, successMetric: "A student can plan a week in under four minutes.",
      originalityNote: "The differentiator is a gentle daily plan that adapts to missed days without shame.",
      priorArt: "Compared with generic planners and Notion templates; sources linked in the brief.",
      coreFeaturesPlanned: 4, coreFeaturesComplete: 4, knownLimitations: "No native mobile app yet; offline mode is limited.",
      demoWorking: true, errorStatesCovered: true, docsComplete: true, testsPassing: true, lintPassing: true,
      accessibilityNotes: "Keyboard-only walkthrough complete, contrast checked, reduced motion respected, labels verified with a screen reader.",
      accessibilityChecked: true, securityNotes: "RLS-style ownership checks and upload validation tested.", responsibleChecked: true,
      openSource: true, license: "MIT", externalReuse: false, externalAdoption: true, reproducible: true,
      contributorAttested: true, githubEvidenceUsed: false, repoOwnershipVerified: false,
      ...overrides,
    },
    contributions: [{ userId: "u1", role: "lead", statement: "I designed the plan model, built the onboarding, and ran the accessibility pass." }],
    attestations: CRITERIA.map((criterion) => ({ criterionCode: criterion.code, reviewerId: "reviewer", level: 4, rationale: "Evidence reviewed against the published descriptor and checked with the team." })),
    evidence: [{ kind: "test-report", source: "peer", url: "https://example.com/tests", label: "Test report" }],
    artifacts: [{ filename: "demo.webp", contentType: "image/webp", sha256: "a".repeat(64) }],
    githubEvidenceCount: 0,
    submitterEmailVerified: true,
    ...extra,
  };
}

describe("deterministic scoring", () => {
  it("scores a complete build identically twice", () => {
    const first = scoreBuild(input());
    const second = scoreBuild(input());
    expect(first.totalPoints).toBe(second.totalPoints);
    expect(first.evidenceSnapshotHash).toBe(second.evidenceSnapshotHash);
    expect(first.items).toHaveLength(9);
  });

  it("caps missing attestations at level 1 and flags them", () => {
    const result = scoreBuild(input({}, { attestations: [] }));
    const originality = result.items.find((item) => item.code === "meaningful_originality");
    expect(originality?.level).toBeLessThanOrEqual(1);
    expect(result.flags.map((flag) => flag.code)).toContain("ATTESTATION_MISSING");
    expect(result.status).not.toBe("published");
  });

  it("keeps an unverified email provisional", () => {
    const result = scoreBuild(input({}, { submitterEmailVerified: false }));
    expect(result.flags.map((flag) => flag.code)).toContain("IDENTITY_UNVERIFIED");
    expect(result.status).toBe("provisional");
  });

  it("applies the GitHub cap only when ownership is verified", () => {
    const verified = scoreBuild(input({ githubEvidenceUsed: true, repoOwnershipVerified: true }, { githubEvidenceCount: 5 }));
    expect(verified.flags.map((flag) => flag.code)).toContain("GITHUB_CAP_APPLIED");
    const unverified = scoreBuild(input({ githubEvidenceUsed: true, repoOwnershipVerified: false }, { githubEvidenceCount: 5 }));
    expect(unverified.flags.map((flag) => flag.code)).toContain("REPO_OWNERSHIP_UNVERIFIED");
  });

  it("supports a published rubric with different weights", () => {
    const custom: Criterion[] = [
      { ...CRITERIA[0], maxPoints: 80 },
      { ...CRITERIA[1], maxPoints: 20 },
    ];
    const result = scoreBuild(input(), custom);
    expect(result.items).toHaveLength(2);
    expect(result.basePoints).toBeLessThanOrEqual(100);
    expect(hashSnapshot(input(), custom)).not.toBe(hashSnapshot(input(), CRITERIA));
  });

  it("never lets bonus exceed ten", () => {
    const result = scoreBuild(input({ externalAdoption: true, openSource: true, reproducible: true }));
    expect(result.bonusPoints).toBeLessThanOrEqual(10);
    expect(result.totalPoints).toBeLessThanOrEqual(110);
  });
});
