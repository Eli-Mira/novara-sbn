export type CapabilityName = "rubric.publish" | "user.manage" | "score.correct" | "score.correct.approve" | "moderation.manage" | "support.access" | "retention.manage";

/** Self-grant is always denied; user management also requires the admin role. */
export function canGrantCapability(input: { actorId: string; targetId: string; actorRole: string; capability: CapabilityName }) {
  if (input.actorId === input.targetId) return { allowed: false as const, reason: "self" as const };
  if (input.capability === "user.manage" && input.actorRole !== "admin") return { allowed: false as const, reason: "admin" as const };
  return { allowed: true as const };
}
