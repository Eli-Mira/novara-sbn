import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";

const localRoot = resolve(process.env.STORAGE_LOCAL_DIR ?? ".data/uploads");

function r2Client() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  const client = new S3Client({
    region: "auto",
    endpoint: process.env.R2_ENDPOINT ?? "https://" + accountId + ".r2.cloudflarestorage.com",
    credentials: { accessKeyId, secretAccessKey },
  });
  return { client, bucket };
}

export function storageDriver() {
  return r2Client() ? "r2" : "local";
}

function safeKey(key: string) {
  if (!/^[a-zA-Z0-9/_-]+\.[a-z0-9]+$/.test(key) || key.includes("..")) throw new Error("Invalid storage key");
  return key;
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  const safe = safeKey(key);
  const r2 = r2Client();
  if (r2) {
    await r2.client.send(new PutObjectCommand({ Bucket: r2.bucket, Key: safe, Body: body, ContentType: contentType, ServerSideEncryption: "AES256" }));
    return;
  }
  const target = join(localRoot, safe);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, body, { mode: 0o600 });
}

export async function getObject(key: string) {
  const safe = safeKey(key);
  const r2 = r2Client();
  if (r2) {
    const result = await r2.client.send(new GetObjectCommand({ Bucket: r2.bucket, Key: safe }));
    if (!result.Body) throw new Error("Object not found");
    return Buffer.from(await result.Body.transformToByteArray());
  }
  return readFile(join(localRoot, safe));
}

export async function deleteObject(key: string) {
  const safe = safeKey(key);
  const r2 = r2Client();
  if (r2) {
    await r2.client.send(new DeleteObjectCommand({ Bucket: r2.bucket, Key: safe }));
    return;
  }
  await unlink(join(localRoot, safe)).catch(() => undefined);
}

export function safeFilename(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "artifact";
}

const allowed = new Set(["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain", "text/markdown"]);

export async function processUpload(file: File) {
  if (file.size === 0) throw new Error("The file is empty.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Artifacts must be 8 MB or smaller.");
  const originalType = file.type || "application/octet-stream";
  if (!allowed.has(originalType)) throw new Error("Upload a PNG, JPEG, WebP, PDF, or plain-text file.");
  let buffer: Buffer = Buffer.from(await file.arrayBuffer());
  let contentType = originalType;
  let extension = safeFilename(file.name).split(".").pop()?.toLowerCase() ?? "bin";

  if (originalType.startsWith("image/")) {
    let meta;
    try {
      meta = await sharp(buffer, { limitInputPixels: 40_000_000 }).metadata();
    } catch {
      throw new Error("That image could not be read. Try a PNG, JPEG, or WebP.");
    }
    if (!meta.width || !meta.height || meta.width < 80 || meta.height < 80) throw new Error("Images need to be at least 80×80 pixels.");
    buffer = await sharp(buffer, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    contentType = "image/webp";
    extension = "webp";
  } else if (originalType === "application/pdf") {
    if (buffer.subarray(0, 5).toString() !== "%PDF-") throw new Error("That file is not a valid PDF.");
    extension = "pdf";
  } else {
    const text = buffer.toString("utf8");
    if (text.includes("\u0000")) throw new Error("That text file contains binary data.");
    if (buffer.length > 1024 * 1024) throw new Error("Text artifacts must be under 1 MB.");
    contentType = originalType === "text/markdown" ? "text/markdown" : "text/plain";
    extension = contentType === "text/markdown" ? "md" : "txt";
  }
  return { buffer, contentType, extension };
}