export type CorrectionPlan = "self-denied" | "stale" | "already-pending" | "second-approver" | "apply-now";

/** Decides how a reviewer correction may proceed before any database write. */
export function planCorrection(input: {
  actorId: string;
  ownerId: string;
  requestedEventId: string;
  latestEventId: string | null;
  hasPending: boolean;
  delta: number;
}): CorrectionPlan {
  if (input.actorId === input.ownerId) return "self-denied";
  if (input.latestEventId !== input.requestedEventId) return "stale";
  if (input.hasPending) return "already-pending";
  return Math.abs(input.delta) > 10 ? "second-approver" : "apply-now";
}

export type DecisionDenial = "decided" | "same-reviewer" | "own-build" | "stale";

/** A correction must be decided by a different reviewer, never the builder. */
export function decideAdjustment(input: {
  actorId: string;
  requesterId: string;
  ownerId: string;
  status: string;
}): DecisionDenial | null {
  if (input.status !== "pending") return "decided";
  if (input.requesterId === input.actorId) return "same-reviewer";
  if (input.ownerId === input.actorId) return "own-build";
  return null;
}
