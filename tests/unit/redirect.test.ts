import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/redirect";

describe("safeNext", () => {
  it("keeps local paths and their query strings", () => {
    expect(safeNext("/settings?tab=account")).toBe("/settings?tab=account");
    expect(safeNext("dashboard")).toBe("/dashboard");
  });

  it("falls back for external, protocol-relative, and script targets", () => {
    expect(safeNext(null)).toBe("/dashboard");
    expect(safeNext("https://attacker.example/steal")).toBe("/dashboard");
    expect(safeNext("//attacker.example/steal")).toBe("/dashboard");
    expect(safeNext("/\\attacker.example/steal")).toBe("/dashboard");
    expect(safeNext("javascript:alert(1)")).toBe("/dashboard");
  });
});
