import { describe, expect, it } from "vitest";
import { decideAdjustment, planCorrection } from "@/lib/correction-policy";

const base = { actorId: "reviewer", ownerId: "builder", requestedEventId: "event-2", latestEventId: "event-2", hasPending: false, delta: 5 };

describe("score correction planning", () => {
  it("denies correcting your own build", () => {
    expect(planCorrection({ ...base, actorId: "builder" })).toBe("self-denied");
  });

  it("rejects a stale score event", () => {
    expect(planCorrection({ ...base, latestEventId: "event-3" })).toBe("stale");
  });

  it("blocks a second request while one is pending", () => {
    expect(planCorrection({ ...base, hasPending: true })).toBe("already-pending");
  });

  it("applies small corrections immediately", () => {
    expect(planCorrection({ ...base, delta: -10 })).toBe("apply-now");
  });

  it("requires a second approver above ten points", () => {
    expect(planCorrection({ ...base, delta: 11 })).toBe("second-approver");
    expect(planCorrection({ ...base, delta: -11 })).toBe("second-approver");
  });
});

describe("deciding a correction", () => {
  it("requires a different reviewer", () => {
    expect(decideAdjustment({ actorId: "reviewer", requesterId: "reviewer", ownerId: "builder", status: "pending" })).toBe("same-reviewer");
  });

  it("denies the builder deciding their own correction", () => {
    expect(decideAdjustment({ actorId: "builder", requesterId: "reviewer", ownerId: "builder", status: "pending" })).toBe("own-build");
  });

  it("allows a different reviewer", () => {
    expect(decideAdjustment({ actorId: "second", requesterId: "reviewer", ownerId: "builder", status: "pending" })).toBeNull();
  });

  it("cannot decide twice", () => {
    expect(decideAdjustment({ actorId: "second", requesterId: "reviewer", ownerId: "builder", status: "approved" })).toBe("decided");
  });
});
