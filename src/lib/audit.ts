import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { eq, asc } from "drizzle-orm";
import { db } from "@/db";
import { auditChainHead, auditEvent } from "@/db/schema";

export const GENESIS_HASH = "0".repeat(64);

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type AuditInput = {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ipHash?: string | null;
  requestId?: string | null;
};

export type AuditEnvelope = {
  sequence: number;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  reason: string | null;
  beforeJson: Record<string, unknown> | null;
  afterJson: Record<string, unknown> | null;
  ipHash: string | null;
  requestId: string | null;
  createdAt: string;
  prevHash: string;
};

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  const object = value as Record<string, unknown>;
  return "{" + Object.keys(object).sort().map((key) => JSON.stringify(key) + ":" + canonicalJson(object[key])).join(",") + "}";
}

export function auditHash(envelope: AuditEnvelope): string {
  return createHash("sha256").update(canonicalJson(envelope)).digest("hex");
}

async function ensureHead(tx: Tx) {
  await tx.insert(auditChainHead).values({ id: 1, lastHash: GENESIS_HASH, sequence: 0 }).onConflictDoNothing();
  const rows = await tx.select().from(auditChainHead).where(eq(auditChainHead.id, 1)).for("update");
  const head = rows[0];
  if (!head) throw new Error("Audit chain head is unavailable");
  return head;
}

export async function appendAuditEventTx(tx: Tx, input: AuditInput) {
  const head = await ensureHead(tx);
  const createdAt = new Date();
  const sequence = head.sequence + 1;
  const envelope: AuditEnvelope = {
    sequence,
    actorId: input.actorId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    reason: input.reason ?? null,
    beforeJson: input.before ?? null,
    afterJson: input.after ?? null,
    ipHash: input.ipHash ?? null,
    requestId: input.requestId ?? null,
    createdAt: createdAt.toISOString(),
    prevHash: head.lastHash,
  };
  const entryHash = auditHash(envelope);
  const id = crypto.randomUUID();

  await tx.insert(auditEvent).values({
    id,
    actorId: input.actorId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    reason: input.reason ?? null,
    beforeJson: input.before ?? null,
    afterJson: input.after ?? null,
    ipHash: input.ipHash ?? null,
    requestId: input.requestId ?? null,
    sequence,
    prevHash: head.lastHash,
    entryHash,
    createdAt,
  });
  await tx.update(auditChainHead).set({ lastHash: entryHash, sequence, updatedAt: createdAt }).where(eq(auditChainHead.id, 1));
  return { id, entryHash, sequence };
}

export async function appendAuditEvent(input: AuditInput) {
  return db.transaction((tx) => appendAuditEventTx(tx, input));
}

export async function verifyAuditChain(): Promise<{
  valid: boolean;
  checked: number;
  brokenAt: number | null;
  headHash: string | null;
}> {
  const rows = await db.select().from(auditEvent).orderBy(asc(auditEvent.sequence));
  let previous = GENESIS_HASH;
  for (const [index, row] of rows.entries()) {
    const envelope: AuditEnvelope = {
      sequence: row.sequence,
      actorId: row.actorId,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      reason: row.reason,
      beforeJson: row.beforeJson as Record<string, unknown> | null,
      afterJson: row.afterJson as Record<string, unknown> | null,
      ipHash: row.ipHash,
      requestId: row.requestId,
      createdAt: row.createdAt.toISOString(),
      prevHash: previous,
    };
    if (row.prevHash !== previous || row.entryHash !== auditHash(envelope)) {
      return { valid: false, checked: index, brokenAt: row.sequence, headHash: null };
    }
    previous = row.entryHash;
  }
  return { valid: true, checked: rows.length, brokenAt: null, headHash: previous };
}

export async function requestContext() {
  try {
    const h = await headers();
    const trustProxy = process.env.TRUST_PROXY_HEADERS === "true";
    const requestId = (trustProxy ? h.get("x-request-id") : null) ?? crypto.randomUUID();
    const forwarded = trustProxy ? h.get("x-forwarded-for") ?? "" : "";
    const ip = forwarded.split(",")[0]?.trim() || "direct";
    const salt = process.env.IP_HASH_SECRET ?? "local-ip-hash";
    const ipHash = createHash("sha256").update(ip + salt).digest("hex").slice(0, 32);
    return { requestId, ipHash };
  } catch {
    return { requestId: "seed-run", ipHash: "seed-run" };
  }
}