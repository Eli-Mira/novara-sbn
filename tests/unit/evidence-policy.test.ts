import { describe, expect, it } from "vitest";
import { decideEvidenceAccess } from "@/lib/evidence-policy";

const base = { isOwner: false, isProjectMember: false, capabilities: [] as string[] };

describe("private evidence access", () => {
  it("grants the submitter member access", () => {
    expect(decideEvidenceAccess({ ...base, isOwner: true })).toEqual({ mode: "member" });
  });

  it("grants project teammates member access", () => {
    expect(decideEvidenceAccess({ ...base, isProjectMember: true })).toEqual({ mode: "member" });
  });

  it("denies a capability alone", () => {
    expect(decideEvidenceAccess({ ...base, capabilities: ["support.access", "score.correct"] })).toBeNull();
  });

  it("scopes support access to an open case", () => {
    expect(decideEvidenceAccess({ ...base, capabilities: ["support.access"], openCaseId: "case-1" })).toEqual({ mode: "support_case", referenceId: "case-1" });
  });

  it("ignores a case without the support capability", () => {
    expect(decideEvidenceAccess({ ...base, openCaseId: "case-1" })).toBeNull();
  });

  it("scopes score correction to an open appeal", () => {
    expect(decideEvidenceAccess({ ...base, capabilities: ["score.correct"], openAppealId: "appeal-1" })).toEqual({ mode: "appeal", referenceId: "appeal-1" });
  });

  it("ignores an appeal without the correction capability", () => {
    expect(decideEvidenceAccess({ ...base, openAppealId: "appeal-1" })).toBeNull();
  });

  it("denies a closed case or appeal", () => {
    expect(decideEvidenceAccess({ ...base, capabilities: ["support.access", "score.correct"], openCaseId: null, openAppealId: null })).toBeNull();
  });
});
