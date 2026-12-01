import { createHmac, createSign, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

const API = "https://api.github.com";
export const GITHUB_STATE_COOKIE = "novara_github_state";

type StatePayload = { state: string; userId: string; buildId: string; exp: number };

export function githubAppConfigured() {
  return Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_PRIVATE_KEY && process.env.GITHUB_APP_SLUG);
}

export function githubAppSlug() {
  return process.env.GITHUB_APP_SLUG ?? "";
}

function secret() {
  const value = process.env.BETTER_AUTH_SECRET;
  if (!value) throw new Error("BETTER_AUTH_SECRET is required for GitHub state");
  return value;
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function createState(buildId: string, userId: string): StatePayload {
  return { state: randomBytes(24).toString("base64url"), userId, buildId, exp: Date.now() + 10 * 60 * 1000 };
}

export function encodeState(payload: StatePayload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return body + "." + sign(body);
}

export function decodeState(value: string | undefined): StatePayload | null {
  if (!value) return null;
  const [body, signature] = value.split(".");
  if (!body || !signature) return null;
  const expected = sign(body);
  if (signature.length !== expected.length) return null;
  let valid = true;
  for (let index = 0; index < expected.length; index += 1) if (signature[index] !== expected[index]) valid = false;
  if (!valid) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as StatePayload;
    return parsed.exp > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

export async function setStateCookie(payload: StatePayload) {
  const store = await cookies();
  store.set(GITHUB_STATE_COOKIE, encodeState(payload), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
}

export async function readStateCookie() {
  const store = await cookies();
  return decodeState(store.get(GITHUB_STATE_COOKIE)?.value);
}

export async function clearStateCookie() {
  const store = await cookies();
  store.delete(GITHUB_STATE_COOKIE);
}

function appJwt() {
  const appId = process.env.GITHUB_APP_ID;
  const rawKey = process.env.GITHUB_APP_PRIVATE_KEY;
  if (!appId || !rawKey) throw new Error("GitHub App credentials are not configured");
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ iat: now - 60, exp: now + 540, iss: appId })).toString("base64url");
  const unsigned = header + "." + payload;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(rawKey.replace(/\\n/g, "\n"));
  return unsigned + "." + signature.toString("base64url");
}

async function githubFetch(path: string, token: string) {
  const response = await fetch(API + path, { headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token, "X-GitHub-Api-Version": "2022-11-28" }, cache: "no-store" });
  if (!response.ok) throw new Error("GitHub request failed with " + response.status);
  return response.json() as Promise<Record<string, unknown>>;
}

export async function installationToken(installationId: string) {
  const response = await fetch(API + "/app/installations/" + installationId + "/access_tokens", { method: "POST", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + appJwt(), "X-GitHub-Api-Version": "2022-11-28" }, cache: "no-store" });
  if (!response.ok) throw new Error("Could not create an installation token");
  const data = (await response.json()) as { token?: string };
  if (!data.token) throw new Error("GitHub returned no installation token");
  return data.token;
}

export async function installationDetails(installationId: string) {
  const response = await fetch(API + "/app/installations/" + installationId, { headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + appJwt(), "X-GitHub-Api-Version": "2022-11-28" }, cache: "no-store" });
  if (!response.ok) throw new Error("Could not read the installation");
  return (await response.json()) as { id: number; account?: { login?: string; type?: string } };
}

export async function installationRepositories(installationId: string) {
  const token = await installationToken(installationId);
  const data = await githubFetch("/installation/repositories?per_page=100", token);
  const repositories = (data.repositories as Array<{ id: number; full_name: string; private: boolean; default_branch: string; html_url: string }> | undefined) ?? [];
  return { token, repositories };
}

export type GithubEvidenceRecord = { kind: string; externalId: string; title: string; url: string; occurredAt: Date | null; metadata: Record<string, unknown> };

export type AuthoredPull = { id: number; number: number; title: string; html_url: string; updated_at: string; merged_at: string | null; user?: { login?: string } };

export function authoredPullEvidence(pulls: AuthoredPull[], authorLogin: string): GithubEvidenceRecord[] {
  const expected = authorLogin.trim().toLowerCase();
  if (!expected) return [];
  return pulls
    .filter((pull) => pull.user?.login?.toLowerCase() === expected)
    .slice(0, 20)
    .map((pull) => ({ kind: "pull_request", externalId: String(pull.id), title: "#" + pull.number + " " + pull.title, url: pull.html_url, occurredAt: pull.updated_at ? new Date(pull.updated_at) : null, metadata: { author: pull.user?.login ?? null, authorshipVerified: true, merged: Boolean(pull.merged_at), demo: false } }));
}

export async function githubIdentity(token: string) {
  const profile = (await githubFetch("/user", token)) as { login?: string };
  if (!profile.login) throw new Error("GitHub returned no account login");
  return profile.login;
}

/**
 * Only pull requests authored by the connected GitHub account are evidence of
 * the student builder. Repository-level checks are intentionally excluded: they
 * show the repository state, not who wrote the code.
 */
export async function pullEvidence(fullName: string, token: string, authorLogin: string): Promise<GithubEvidenceRecord[]> {
  const pulls = (await githubFetch("/repos/" + fullName + "/pulls?state=all&per_page=50&sort=updated", token)) as unknown as AuthoredPull[];
  return authoredPullEvidence(pulls, authorLogin);
}