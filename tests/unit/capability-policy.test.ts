import { describe, expect, it } from "vitest";
import { canGrantCapability } from "@/lib/capability-policy";

describe("capability grants", () => {
  it("blocks self-granting any capability", () => {
    expect(canGrantCapability({ actorId: "same", targetId: "same", actorRole: "admin", capability: "score.correct" })).toEqual({ allowed: false, reason: "self" });
  });

  it("requires the admin role to grant user management", () => {
    expect(canGrantCapability({ actorId: "a", targetId: "b", actorRole: "student", capability: "user.manage" })).toEqual({ allowed: false, reason: "admin" });
  });

  it("allows an admin to grant user management to someone else", () => {
    expect(canGrantCapability({ actorId: "a", targetId: "b", actorRole: "admin", capability: "user.manage" })).toEqual({ allowed: true });
  });

  it("allows non-admin capabilities between different people", () => {
    expect(canGrantCapability({ actorId: "a", targetId: "b", actorRole: "student", capability: "support.access" })).toEqual({ allowed: true });
  });
});
