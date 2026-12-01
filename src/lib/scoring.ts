import { createHash } from "node:crypto";
import {
  CRITERIA,
  LEVEL_FRACTIONS,
  RUBRIC_ENGINE_VERSION,
  RUBRIC_VERSION,
  pointsFor,
  rubricChecksum,
  type Criterion,
  type CriterionCode,
} from "@/lib/rubric";

export type ScoreFlag = {
  code: string;
  severity: "info" | "medium" | "high" | "critical";
  message: string;
};

export type ScoringBuild = {
  id: string;
  title: string;
  summary: string;
  category: string;
  repoUrl: string | null;
  demoUrl: string | null;
  docsUrl: string | null;
  problemStatement: string | null;
  targetUser: string | null;
  userConversations: number;
  successMetric: string | null;
  originalityNote: string | null;
  priorArt: string | null;
  coreFeaturesPlanned: number;
  coreFeaturesComplete: number;
  knownLimitations: string | null;
  demoWorking: boolean;
  errorStatesCovered: boolean;
  docsComplete: boolean;
  testsPassing: boolean;
  lintPassing: boolean;
  accessibilityNotes: string | null;
  accessibilityChecked: boolean;
  securityNotes: string | null;
  responsibleChecked: boolean;
  openSource: boolean;
  license: string | null;
  externalReuse: boolean;
  externalAdoption: boolean;
  reproducible: boolean;
  contributorAttested: boolean;
  githubEvidenceUsed: boolean;
  repoOwnershipVerified: boolean;
};

export type ScoringContribution = {
  userId: string;
  role: string;
  statement: string;
};

export type ScoringAttestation = {
  criterionCode: string;
  reviewerId: string;
  level: number;
  rationale: string;
};

export type ScoringEvidence = {
  kind: string;
  source: string;
  url: string | null;
  label: string;
};

export type ScoringArtifact = {
  filename: string;
  contentType: string;
  sha256: string;
};

export type ScoringInput = {
  build: ScoringBuild;
  contributions: ScoringContribution[];
  attestations: ScoringAttestation[];
  evidence: ScoringEvidence[];
  artifacts: ScoringArtifact[];
  githubEvidenceCount: number;
  submitterEmailVerified: boolean;
};

export type ScoreItemResult = {
  code: CriterionCode;
  title: string;
  points: number;
  maxPoints: number;
  level: number;
  rationale: string;
  judgment: "automatic" | "attested" | "mixed";
  reviewerId: string | null;
  evidenceRefs: string[];
};

export type ScoreResult = {
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
  confidence: "high" | "medium" | "low";
  status: "published" | "provisional" | "under_review";
  flags: ScoreFlag[];
  items: ScoreItemResult[];
  engineVersion: string;
  rubricVersion: string;
  evidenceSnapshotHash: string;
};

function text(value: string | null | undefined, minimum = 20): boolean {
  return Boolean(value && value.trim().length >= minimum);
}

function validHttpUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function autoLevel(
  code: CriterionCode,
  input: ScoringInput,
): { level: number; rationale: string; missing: boolean } {
  const { build, contributions, evidence, artifacts } = input;
  switch (code) {
    case "problem_usefulness": {
      const checks = [
        text(build.problemStatement, 40),
        text(build.targetUser, 3),
        build.userConversations >= 3,
        text(build.successMetric, 10),
      ];
      const count = checks.filter(Boolean).length;
      return {
        level: count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4,
        rationale: `${count}/4 research signals present: problem statement, target user, 3+ conversations, success metric.`,
        missing: count < 4,
      };
    }
    case "meaningful_originality":
      return {
        level: text(build.originalityNote, 30) && text(build.priorArt, 10) ? 3 : 1,
        rationale: "Originality is reviewer-attested; the automatic check only verifies a rationale and prior-art note exist.",
        missing: !text(build.originalityNote, 30),
      };
    case "functional_completeness": {
      if (build.coreFeaturesPlanned <= 0) {
        return { level: 0, rationale: "No scoped feature list was provided.", missing: true };
      }
      const ratio = Math.min(1, build.coreFeaturesComplete / build.coreFeaturesPlanned);
      let level = ratio >= 1 ? 4 : ratio >= 0.75 ? 3 : ratio >= 0.5 ? 2 : 1;
      if (level > 2 && !text(build.knownLimitations, 20)) level = 2;
      return {
        level,
        rationale: `${build.coreFeaturesComplete}/${build.coreFeaturesPlanned} core features complete; known limitations ${text(build.knownLimitations, 20) ? "documented" : "missing"}.`,
        missing: build.coreFeaturesComplete < build.coreFeaturesPlanned,
      };
    }
    case "working_demo_quality": {
      if (!validHttpUrl(build.demoUrl)) {
        return { level: 0, rationale: "No valid demo URL was provided.", missing: true };
      }
      if (!build.demoWorking) {
        return { level: 1, rationale: "A demo URL exists but the submitter did not confirm it works.", missing: true };
      }
      return {
        level: build.errorStatesCovered ? 4 : 3,
        rationale: build.errorStatesCovered
          ? "Working demo with empty/error states confirmed."
          : "Working demo confirmed; error/empty states were not evidenced.",
        missing: !build.errorStatesCovered,
      };
    }
    case "documentation": {
      if (!build.docsComplete) {
        return { level: validHttpUrl(build.docsUrl) ? 1 : 0, rationale: "Documentation is not marked complete.", missing: true };
      }
      if (!validHttpUrl(build.docsUrl)) {
        return { level: 1, rationale: "Docs are marked complete but no valid docs URL was provided.", missing: true };
      }
      return {
        level: text(build.knownLimitations, 20) ? 4 : 3,
        rationale: text(build.knownLimitations, 20)
          ? "Docs meet the completeness check and state limitations."
          : "Docs meet the completeness check; limitations are not stated.",
        missing: !text(build.knownLimitations, 20),
      };
    }
    case "code_quality": {
      if (!validHttpUrl(build.repoUrl)) {
        return { level: 0, rationale: "No valid repository URL was provided.", missing: true };
      }
      if (!build.testsPassing) {
        return { level: 1, rationale: "Repository exists but tests were not reported passing.", missing: true };
      }
      if (!build.lintPassing) {
        return { level: 2, rationale: "Tests pass but lint/type checks were not reported.", missing: true };
      }
      return {
        level: evidence.length + artifacts.length >= 2 ? 4 : 3,
        rationale: `Tests and lint pass; ${evidence.length + artifacts.length} evidence/artifact item(s) attached.`,
        missing: false,
      };
    }
    case "accessibility_inclusion": {
      if (!build.accessibilityChecked) {
        return { level: 0, rationale: "No accessibility check was reported.", missing: true };
      }
      if (!text(build.accessibilityNotes, 30)) {
        return { level: 1, rationale: "Accessibility was checked but no usable evidence notes were provided.", missing: true };
      }
      return {
        level: text(build.accessibilityNotes, 100) ? 4 : 3,
        rationale: "Accessibility check and notes are present; manual assistive-technology confirmation affects the top level.",
        missing: !text(build.accessibilityNotes, 100),
      };
    }
    case "verified_difficulty":
      return {
        level: 4,
        rationale: "Difficulty is set only by a reviewer attestation, normalized for team size and duration.",
        missing: false,
      };
    case "collaboration_contribution": {
      if (contributions.length === 0) {
        return { level: 0, rationale: "No contribution statements were provided.", missing: true };
      }
      const clear = contributions.every((c) => text(c.statement, 40));
      const peer = evidence.some((e) => e.source === "peer");
      if (!build.contributorAttested) {
        return { level: clear ? 2 : 1, rationale: "Contribution statements exist but the submitter attestation is missing.", missing: true };
      }
      if (clear && peer) {
        return { level: 4, rationale: "Clear individual statements, submitter attestation, and peer evidence.", missing: false };
      }
      return {
        level: clear ? 3 : 1,
        rationale: clear
          ? "Clear individual statements and submitter attestation; no peer evidence."
          : "At least one contribution statement is too vague.",
        missing: !clear,
      };
    }
  }
}

function severityRank(severity: ScoreFlag["severity"]): number {
  return { info: 0, medium: 1, high: 2, critical: 3 }[severity];
}

function addFlag(flags: ScoreFlag[], flag: ScoreFlag) {
  if (!flags.some((item) => item.code === flag.code)) flags.push(flag);
}

export function hashSnapshot(input: ScoringInput, criteria: readonly Criterion[] = CRITERIA): string {
  const snapshot = {
    rubricChecksum: rubricChecksum(criteria),
    rubricVersion: RUBRIC_VERSION,
    engineVersion: RUBRIC_ENGINE_VERSION,
    build: input.build,
    contributions: [...input.contributions].sort((a, b) => a.userId.localeCompare(b.userId)),
    attestations: [...input.attestations].sort((a, b) => a.criterionCode.localeCompare(b.criterionCode)),
    evidence: [...input.evidence].map((e) => [e.kind, e.source, e.url, e.label]).sort(),
    artifacts: [...input.artifacts].map((a) => [a.filename, a.contentType, a.sha256]).sort(),
    githubEvidenceCount: input.githubEvidenceCount,
    submitterEmailVerified: input.submitterEmailVerified,
  };
  return createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
}

export function scoreBuild(input: ScoringInput, criteria: readonly Criterion[] = CRITERIA): ScoreResult {
  const flags: ScoreFlag[] = [];
  const attestationByCode = new Map(input.attestations.map((a) => [a.criterionCode, a]));
  const items: ScoreItemResult[] = [];

  const missingAttestationCodes: string[] = [];

  for (const criterion of criteria) {
    const auto = autoLevel(criterion.code, input);
    const attestation = attestationByCode.get(criterion.code);
    let level = auto.level;
    let judgment: ScoreItemResult["judgment"] = "automatic";
    let reviewerId: string | null = null;
    let rationale = auto.rationale;
    const refs = [criterion.evidenceRequired];

    if (criterion.attestationRequired) {
      if (!attestation) {
        missingAttestationCodes.push(criterion.code);
        level = Math.min(auto.level, 1);
        rationale += " No reviewer attestation is recorded, so this criterion is capped at level 1 (40%).";
      } else {
        reviewerId = attestation.reviewerId;
        level = criterion.pureAttestation ? attestation.level : Math.min(auto.level, attestation.level);
        judgment = criterion.pureAttestation ? "attested" : "mixed";
        rationale = `${auto.rationale} Reviewer level: ${attestation.level}. ${attestation.rationale}`;
        refs.push("reviewer attestation");
      }
    }

    level = Math.max(0, Math.min(4, Math.trunc(level)));
    items.push({
      code: criterion.code,
      title: criterion.title,
      points: pointsFor(criterion.maxPoints, level),
      maxPoints: criterion.maxPoints,
      level,
      rationale,
      judgment,
      reviewerId,
      evidenceRefs: refs,
    });
  }

  if (missingAttestationCodes.length > 0) {
    addFlag(flags, {
      code: "ATTESTATION_MISSING",
      severity: "medium",
      message: `Missing reviewer attestation for: ${missingAttestationCodes.join(", ")}.`,
    });
  }

  if (input.githubEvidenceCount > 0 && !input.build.repoOwnershipVerified) {
    addFlag(flags, {
      code: "REPO_OWNERSHIP_UNVERIFIED",
      severity: "medium",
      message: "GitHub evidence is attached but repository ownership is not verified. GitHub evidence is ignored.",
    });
  }

  const hasAnyEvidence =
    input.evidence.length > 0 ||
    input.artifacts.length > 0 ||
    validHttpUrl(input.build.repoUrl) ||
    validHttpUrl(input.build.demoUrl) ||
    validHttpUrl(input.build.docsUrl);
  if (!hasAnyEvidence) {
    addFlag(flags, {
      code: "SELF_REPORT_ONLY",
      severity: "medium",
      message: "No external link, artifact, or evidence item supports the submission.",
    });
  }

  if (input.contributions.some((c) => !text(c.statement, 40))) {
    addFlag(flags, {
      code: "CONTRIBUTION_UNCLEAR",
      severity: "medium",
      message: "At least one contribution statement is too short to explain individual work.",
    });
  }

  if (!input.submitterEmailVerified) {
    addFlag(flags, {
      code: "IDENTITY_UNVERIFIED",
      severity: "medium",
      message: "The submitter email is not verified; the score stays provisional.",
    });
  }

  if (input.githubEvidenceCount > 0 && input.build.repoOwnershipVerified) {
    const codeItem = items.find((i) => i.code === "code_quality");
    const difficultyItem = items.find((i) => i.code === "verified_difficulty");
    if (codeItem && difficultyItem && codeItem.points + difficultyItem.points > 10) {
      const allowed = Math.max(0, 10 - difficultyItem.points);
      const removed = codeItem.points - allowed;
      codeItem.points = allowed;
      codeItem.rationale += ` GitHub-derived evidence is capped at 10 base points; ${removed} point(s) were removed from this item.`;
      addFlag(flags, {
        code: "GITHUB_CAP_APPLIED",
        severity: "info",
        message: `GitHub-derived evidence cap reduced code quality by ${removed} point(s).`,
      });
    }
  }

  const basePoints = items.reduce((sum, item) => sum + item.points, 0);
  let bonusPoints = 0;
  if (input.build.externalAdoption) bonusPoints += 4;
  if (input.build.openSource && text(input.build.license, 2) && validHttpUrl(input.build.repoUrl)) bonusPoints += 3;
  const accessibility = items.find((i) => i.code === "accessibility_inclusion");
  if (accessibility?.level === 4 && accessibility.judgment !== "automatic") bonusPoints += 2;
  if (input.build.reproducible) bonusPoints += 1;
  bonusPoints = Math.min(10, bonusPoints);

  const hasHigh = flags.some((flag) => severityRank(flag.severity) >= 2);
  const hasMedium = flags.some((flag) => severityRank(flag.severity) === 1);
  if (hasHigh) {
    bonusPoints = 0;
    addFlag(flags, { code: "BONUS_BLOCKED", severity: "info", message: "Bonus points were withheld because a high-severity integrity flag is open." });
  }

  const confidence: ScoreResult["confidence"] = hasHigh
    ? "low"
    : hasMedium || missingAttestationCodes.length > 0
      ? "medium"
      : "high";
  const status: ScoreResult["status"] = hasHigh ? "under_review" : confidence === "high" ? "published" : "provisional";

  return {
    basePoints: Math.min(100, basePoints),
    bonusPoints,
    totalPoints: Math.min(110, basePoints + bonusPoints),
    confidence,
    status,
    flags,
    items,
    engineVersion: RUBRIC_ENGINE_VERSION,
    rubricVersion: RUBRIC_VERSION,
    evidenceSnapshotHash: hashSnapshot(input, criteria),
  };
}

export function levelFraction(level: number): number {
  return LEVEL_FRACTIONS[Math.max(0, Math.min(4, Math.trunc(level)))];
}