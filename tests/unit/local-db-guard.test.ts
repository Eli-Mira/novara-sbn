import { describe, expect, it } from "vitest";
import { isLocalDatabaseUrl } from "@/lib/local-db-guard";

describe("local database guard", () => {
  it("accepts loopback hosts", () => {
    expect(isLocalDatabaseUrl("postgresql://postgres:sbn@localhost:55432/sbn")).toBe(true);
    expect(isLocalDatabaseUrl("postgresql://postgres:sbn@127.0.0.1:55432/sbn")).toBe(true);
  });

  it("rejects a remote host even when the URL mentions localhost", () => {
    expect(isLocalDatabaseUrl("postgresql://postgres:localhost@db.example.com:5432/sbn")).toBe(false);
    expect(isLocalDatabaseUrl("postgresql://postgres:sbn@localhost.evil.example/sbn")).toBe(false);
  });

  it("rejects a malformed URL", () => {
    expect(isLocalDatabaseUrl("not a url")).toBe(false);
  });
});
