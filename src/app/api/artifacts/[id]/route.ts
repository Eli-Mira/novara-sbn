import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { build, buildArtifact } from "@/db/schema";
import { getSession } from "@/lib/session";
import { appendAuditEvent } from "@/lib/audit";
import { resolveEvidenceAccess } from "@/lib/evidence-access";
import { getObject } from "@/lib/storage";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const current = await getSession();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const rows = await db.select({ artifact: buildArtifact, build }).from(buildArtifact).innerJoin(build, eq(buildArtifact.buildId, build.id)).where(eq(buildArtifact.id, id)).limit(1);
  const row = rows[0];
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const access = await resolveEvidenceAccess(current, row.build.id);
  if (!access) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (access.mode !== "member") {
    await appendAuditEvent({ actorId: current.user.id, action: "private_evidence.downloaded", entityType: "build", entityId: row.build.id, reason: access.mode === "support_case" ? "Open support case " + access.referenceId : "Open appeal " + access.referenceId, after: { artifactId: row.artifact.id, scope: access.mode, referenceId: access.referenceId } });
  }
  const body = await getObject(row.artifact.storageKey);
  const digest = createHash("sha256").update(body).digest("hex");
  if (row.artifact.sha256 && digest !== row.artifact.sha256) return NextResponse.json({ error: "The stored file failed its integrity check." }, { status: 500 });
  const inline = row.artifact.contentType.startsWith("image/");
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": row.artifact.contentType,
      "Content-Disposition": (inline ? "inline" : "attachment") + '; filename="' + row.artifact.filename.replace(/"/g, "") + '"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}