export type EvidenceAccess = { mode: "member" } | { mode: "support_case" | "appeal"; referenceId: string };

export type EvidencePolicyInput = {
  isOwner: boolean;
  isProjectMember: boolean;
  capabilities: readonly string[];
  openCaseId?: string | null;
  openAppealId?: string | null;
};

/**
 * Pure authorization rule for private evidence. Ownership or project membership
 * grants member access. A capability alone never grants access: the caller must
 * also present an open, build-linked case or appeal.
 */
export function decideEvidenceAccess(input: EvidencePolicyInput): EvidenceAccess | null {
  if (input.isOwner || input.isProjectMember) return { mode: "member" };
  if (input.capabilities.includes("support.access") && input.openCaseId) return { mode: "support_case", referenceId: input.openCaseId };
  if (input.capabilities.includes("score.correct") && input.openAppealId) return { mode: "appeal", referenceId: input.openAppealId };
  return null;
}
