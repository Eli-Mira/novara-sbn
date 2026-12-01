import { createHash } from "node:crypto";

export const RUBRIC_VERSION = "1.0.0";
export const RUBRIC_ENGINE_VERSION = "sbn-engine-1.0.0";
export const RUBRIC_POLICY_VERSION = "2026-11-30";

export type CriterionCode =
  | "problem_usefulness"
  | "meaningful_originality"
  | "functional_completeness"
  | "working_demo_quality"
  | "documentation"
  | "code_quality"
  | "accessibility_inclusion"
  | "verified_difficulty"
  | "collaboration_contribution";

export type Criterion = {
  code: CriterionCode;
  title: string;
  maxPoints: number;
  description: string;
  evidenceRequired: string;
  attestationRequired: boolean;
  pureAttestation?: boolean;
};

export const CRITERIA: Criterion[] = [
  {
    code: "problem_usefulness",
    title: "Problem usefulness",
    maxPoints: 15,
    description: "A specific user, an observed problem, a clear success metric, and a scoped first release.",
    evidenceRequired: "Problem statement, 3+ user conversations, success metric, scope note.",
    attestationRequired: true,
  },
  {
    code: "meaningful_originality",
    title: "Meaningful originality",
    maxPoints: 15,
    description: "A defensible difference in insight, approach, or execution; prior art is attributed.",
    evidenceRequired: "Comparison, design rationale, attribution, demo of the differentiator.",
    attestationRequired: true,
    pureAttestation: true,
  },
  {
    code: "functional_completeness",
    title: "Functional completeness",
    maxPoints: 10,
    description: "The core flow works end to end and known gaps are stated.",
    evidenceRequired: "Demo, test report, known limitations.",
    attestationRequired: false,
  },
  {
    code: "working_demo_quality",
    title: "Working demo quality",
    maxPoints: 15,
    description: "A reviewer can run or use it without the author; sample data and failure states exist.",
    evidenceRequired: "Live demo or recorded walkthrough, runbook, seeded data, error-state screenshots.",
    attestationRequired: false,
  },
  {
    code: "documentation",
    title: "Documentation",
    maxPoints: 10,
    description: "Setup, architecture, usage, decisions, limitations, and attribution are peer-readable.",
    evidenceRequired: "README, architecture note, usage, ADRs, limitations, license.",
    attestationRequired: true,
  },
  {
    code: "code_quality",
    title: "Code quality",
    maxPoints: 10,
    description: "Clear structure, types, tests, error handling, safe defaults, dependency hygiene.",
    evidenceRequired: "Repo tree, test and lint results, dependency manifest.",
    attestationRequired: true,
  },
  {
    code: "accessibility_inclusion",
    title: "Accessibility and inclusion",
    maxPoints: 10,
    description: "Keyboard, contrast, labels, focus, reduced motion, and clear errors are handled.",
    evidenceRequired: "Automated accessibility report, manual keyboard/contrast evidence.",
    attestationRequired: true,
  },
  {
    code: "verified_difficulty",
    title: "Verified difficulty",
    maxPoints: 10,
    description: "Non-trivial work for the team size and time, with evidence of trade-offs.",
    evidenceRequired: "Architecture, ADRs, performance/security notes, constraints.",
    attestationRequired: true,
    pureAttestation: true,
  },
  {
    code: "collaboration_contribution",
    title: "Collaboration and contribution",
    maxPoints: 5,
    description: "Individual contribution is clear, handoffs are documented, and reviews are real.",
    evidenceRequired: "Contribution statements, task events, PR reviews, peer input capped at 2/5.",
    attestationRequired: true,
  },
];

export const BONUSES = [
  { code: "external_adoption", title: "Verified use outside the team", maxPoints: 4 },
  { code: "open_source_reuse", title: "Open-source reuse or contribution", maxPoints: 3 },
  { code: "exceptional_accessibility", title: "Exceptional accessibility", maxPoints: 2 },
  { code: "reproducibility", title: "Reproducible artifact", maxPoints: 1 },
] as const;

export const LEVEL_FRACTIONS = [0, 0.4, 0.6, 0.8, 1] as const;

export function pointsFor(maxPoints: number, level: number): number {
  const safeLevel = Math.max(0, Math.min(4, Math.trunc(level)));
  return Math.round(maxPoints * LEVEL_FRACTIONS[safeLevel]);
}

export function rubricChecksum(criteria: readonly Criterion[] = CRITERIA): string {
  const canonical = JSON.stringify(
    criteria.map((c) => [c.code, c.maxPoints, c.attestationRequired, c.pureAttestation ?? false]),
  );
  return createHash("sha256").update(canonical).digest("hex");
}

export function validateRubric(criteria: readonly Criterion[] = CRITERIA): string[] {
  const errors: string[] = [];
  const total = criteria.reduce((sum, item) => sum + item.maxPoints, 0);
  if (total !== 100) errors.push(`Base weights must sum to 100, got ${total}`);
  if (new Set(criteria.map((c) => c.code)).size !== criteria.length) errors.push("Criterion codes must be unique");
  for (const item of criteria) {
    if (item.maxPoints <= 0) errors.push(`${item.code} must have positive points`);
    if (!item.evidenceRequired.trim()) errors.push(`${item.code} needs an evidence descriptor`);
  }
  const bonusTotal = BONUSES.reduce((sum, item) => sum + item.maxPoints, 0);
  if (bonusTotal !== 10) errors.push(`Bonus weights must sum to 10, got ${bonusTotal}`);
  return errors;
}
