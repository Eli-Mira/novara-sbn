import { describe, expect, it } from "vitest";
import { BONUSES, CRITERIA, pointsFor, rubricChecksum, validateRubric, type Criterion } from "@/lib/rubric";

describe("rubric contract", () => {
  it("has the published 100-point base and 10-point bonus", () => {
    expect(CRITERIA.reduce((sum, item) => sum + item.maxPoints, 0)).toBe(100);
    expect(BONUSES.reduce((sum, item) => sum + item.maxPoints, 0)).toBe(10);
    expect(validateRubric()).toEqual([]);
  });

  it("maps levels to the exact point bands", () => {
    expect([0, 1, 2, 3, 4].map((level) => pointsFor(15, level))).toEqual([0, 6, 9, 12, 15]);
    expect([0, 1, 2, 3, 4].map((level) => pointsFor(10, level))).toEqual([0, 4, 6, 8, 10]);
    expect([0, 1, 2, 3, 4].map((level) => pointsFor(5, level))).toEqual([0, 2, 3, 4, 5]);
  });

  it("rejects duplicate codes and wrong totals", () => {
    const broken: Criterion[] = [
      { ...CRITERIA[0], maxPoints: 90 },
      { ...CRITERIA[1], code: "problem_usefulness", maxPoints: 2 },
    ];
    expect(validateRubric(broken).some((error) => error.includes("sum to 100"))).toBe(true);
    expect(validateRubric(broken).some((error) => error.includes("unique"))).toBe(true);
  });

  it("changes the checksum when a weight changes", () => {
    const changed = CRITERIA.map((item, index) => (index === 0 ? { ...item, maxPoints: 14 } : item));
    expect(rubricChecksum(changed)).not.toBe(rubricChecksum(CRITERIA));
  });
});
