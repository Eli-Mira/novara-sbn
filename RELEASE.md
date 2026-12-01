# Release — Novara (Student Builder Network)

Status: **pilot release candidate**, brand migrated to Novara and verified locally on 2026-12-01. It has not been deployed to a live domain and no production accounts, billing, or real student data exist.

## 1. Release scope

- Single tenant, adults 18+, demo-data pilot.
- Next.js 16.4.6 / React 19.3.1 / Node 24.x / PostgreSQL 16.
- Public discovery and portfolios; authenticated team execution, builds, evidence, private scores, support, settings, and admin.
- No payment, no minors, no multi-tenancy, no automated deletion, no score-based punishment.
- **Verification boundary:** email verification plus an 18+ attestation. School/major are self-declared; no student ID or transcript is collected. The operator confirms cohort membership before inviting someone (D21).

**Do not ship with:** demo mode on, SQLite or local storage in production, an unverified email sender, no database backup, or real student data before the privacy/retention review in section 8.

## 2. External prerequisites (owner action required)

| # | Prerequisite | Why | Acceptance |
|---|---|---|---|
| 1 | Dedicated Novara GitHub organization | The GitHub App and OAuth app must outlive any student | Org owns both apps; student cannot revoke org ownership |
| 2 | GitHub OAuth app | Login with GitHub | Callback `https://<domain>/api/auth/callback/github`; client id/secret in env |
| 3 | GitHub App | Read-only repository evidence | Callback `https://<domain>/api/integrations/github/callback`; permissions: Contents read, Pull requests read, Actions read, Metadata read; installed only on selected repos |
| 4 | Resend account + verified sending domain | Verification, reset, warnings | SPF/DKIM verified; test message delivered; `EMAIL_FROM` uses that domain |
| 5 | Managed Postgres 16 (Neon or equivalent) | Production data | TLS required; least-privilege app role; PITR/backup enabled; connection limit ≥ 10 |
| 6 | Cloudflare R2 bucket + credentials | Private artifact storage | Bucket private; lifecycle policy; CORS not public; credentials scoped to bucket |
| 7 | Vercel project (Hobby for pilot) | Hosting | Node 24.x; production env vars set; domain verified; deployment protection off for public pages |
| 8 | Custom domain + TLS | OAuth callbacks, email links | HTTPS only; `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` match exactly |
| 9 | Error monitoring (Sentry or Vercel logs) | Detect failures | Alert on 5xx and health failure; no PII in payloads |
| 10 | Privacy notice and support owner | Legal/operational | Named owner, published privacy/terms, working support inbox |
| 11 | Retention/deletion operator | Human review | Named operator trained on section 8; no automatic deletion |
| 12 | Penetration test / security review | External assurance | Before real student data; scope auth, IDOR, upload, admin |
| 13 | Cohort verification owner | D21 boundary | Named operator confirms each invitee is an adult student out-of-band; no ID documents stored |

The free tiers are for the pilot/demo only. Check current provider limits before inviting a cohort; do not assume unlimited storage, email, or database connections.

## 3. Environment variables

Copy `.env.example` and set:

**Required**
- `DATABASE_URL` — managed Postgres URL with TLS.
- `BETTER_AUTH_SECRET` — at least 32 random characters; keep stable after launch.
- `BETTER_AUTH_URL` — exact public origin, e.g. `https://novara.example`.
- `NEXT_PUBLIC_APP_URL` — same origin.
- `IP_HASH_SECRET` — long random value used for rate-limit hashing.

**Email**
- `EMAIL_DRIVER=resend`
- `RESEND_API_KEY`
- `EMAIL_FROM=Novara <hello@your-domain>`

**Storage**
- `STORAGE_DRIVER=r2`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`

**Optional OAuth/evidence**
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`
- `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_PRIVATE_KEY` (PEM with newlines or `\n`), `GITHUB_WEBHOOK_SECRET`

**Release locks**
- `NEXT_PUBLIC_DEMO_MODE=false` (or unset).
- `NODE_ENV=production` (Vercel sets this).
- `CRON_SECRET` — reserved for future scheduled work; no cron route is shipped. Do not point an external cron at an endpoint that does not exist.

Do not commit `.env.local`. Do not reuse the local demo password or database password in production.

## 4. Deploy procedure

1. **Back up** the current database (section 6) and confirm the backup restores into a scratch database.
2. **Create the production database** and a least-privilege role. Keep the owner/migration role separate from the runtime role if the provider allows it.
3. **Set environment variables** in Vercel for Production (and Preview only with a separate database).
4. **Install and verify locally against the production-like env:**
   ```powershell
   npm ci
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
5. **Apply migrations** from a trusted machine:
   ```powershell
   $env:DATABASE_URL="postgresql://..."
   npx drizzle-kit migrate
   ```
   Review `drizzle/*.sql` before applying. Never run `db:seed` against production; it refuses non-local URLs and truncates tables.
6. **Deploy** the repository through Vercel. Build command: `npm run build`; install: `npm ci`; Node 24.x.
7. **Run the release environment check** with the production variables:
   ```powershell
   npm run release:check
   ```
   It fails on demo mode, localhost DB, HTTP origin, missing email/storage, short secrets, or partial GitHub configuration.
8. **Verify** (section 5) before inviting anyone.
9. **Publish the rubric** in `/admin/rubric` using a product-owner account. The app can score only with an active rubric version.
10. **Invite a small cohort** only after the external prerequisites are signed off.

### Database migration policy

- Migrations are forward-only and reviewed in the PR.
- Take a backup before every migration.
- For destructive changes, use expand/contract: add nullable column, backfill, switch reads, then drop in a later release.
- Test restore, not just dump.

## 5. Post-deploy verification

Run these against the deployed origin:

```powershell
Invoke-WebRequest -UseBasicParsing https://<domain>/api/health
Invoke-WebRequest -UseBasicParsing https://<domain>/ 
Invoke-WebRequest -UseBasicParsing https://<domain>/discover
Invoke-WebRequest -UseBasicParsing https://<domain>/transparency
Invoke-WebRequest -UseBasicParsing https://<domain>/robots.txt
Invoke-WebRequest -UseBasicParsing https://<domain>/sitemap.xml
```

Expected: health `200 {"status":"ok"}`; public pages 200; protected pages redirect to `/login`; `X-Robots-Tag: noindex` on authenticated areas; HSTS and CSP present; no demo-mail page (404 in production).

Then, with a real test account you are authorized to create:

1. Sign up, verify email, complete onboarding (18+ confirmation).
2. Sign out and back in; confirm the session cookie is HTTP-only and Secure on HTTPS.
3. Apply to an idea; accept/decline as the owner; confirm the accepted applicant becomes a project member and the declined applicant is notified.
4. Create a build, upload a PNG/PDF, add individual contribution evidence, rescore. Confirm the score is visible only to members.
5. Attempt to open another student's build, artifact URL, support case, and admin page. Expected: 404/403, never data.
6. Request export; confirm the JSON downloads and excludes private support notes and other users' data.
7. Submit a data deletion request; confirm it stops at `ready_for_operator` and does not delete.
8. Change email; confirm old-address confirmation then new-address verification.
9. Disconnect GitHub evidence; confirm login remains and evidence is no longer synced.
10. Run axe on the main pages at desktop and 360 px.

## 6. Backup and restore

### Backup

```powershell
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
pg_dump $env:DATABASE_URL -Fc -f "novara-$stamp.dump"
```

- Store encrypted off-provider (or use Neon PITR plus an independent dump).
- Keep at least 7 daily and 4 weekly copies for the pilot; define the real schedule with the data owner.
- R2: enable versioning/lifecycle; document the bucket and retention.
- Test restore quarterly and before any destructive migration.

### Restore

```powershell
# Restore into a NEW scratch database first. Never overwrite production without an incident decision.
$env:SCRATCH_URL="postgresql://..."
pg_restore --clean --if-exists --no-owner -d $env:SCRATCH_URL "novara-YYYYMMDD-HHmmss.dump"
```

After restore: verify row counts for `user`, `build`, `score_run`, `audit_event`; run `verifyAuditChain` through `/admin/audit`; confirm login with a known test account. Rotate any secret that may have been exposed. Restoring an older database also rolls back audit events; document the restored point in the incident record.

## 7. Rollback

1. **Application only:** promote the previous Vercel deployment. This is safe if the schema is backward compatible.
2. **Schema + app:** deploy the previous app version first, then restore the pre-migration backup only if the migration is not backward compatible. Prefer a forward fix.
3. **Storage/email:** keep the previous bucket/domain configuration until the new deployment is verified. Do not delete the old bucket.
4. **Auth:** never rotate `BETTER_AUTH_SECRET` during a simple rollback; it invalidates every session. Rotate only for a security incident, and announce the forced sign-out.

Record the incident, the affected time window, and the restored backup timestamp.

## 8. Retention and deletion operator runbook

### Scheduled inactivity review

1. Run the read-only scan:
   ```powershell
   npm run retention:scan
   ```
   It reports accounts at or past 24 months minus 30 days, excluding anyone warned in the last 30 days. It never deletes.
2. Review the list for legitimate exceptions (support case, appeal, legal hold, recent offline contact). Record the decision.
3. Send warnings:
   ```powershell
   npm run retention:warn
   ```
   This requires `--warn --apply` internally, records a `retention_action` warning, and queues/sends the email. It still does **not** delete.
4. After the 30-day warning, a human reviews again. In `/admin/retention`, schedule a retention review and open a data request if the student asks for deletion. The UI cannot mark deletion complete.

### Deletion request (human, irreversible)

**Never delete because a score is low. Never delete without a request or a completed retention review.**

1. Confirm the request in the student's authenticated session or a verified support thread. Email-only requests need a second verification.
2. Confirm the cooling-off period and that an export was offered. The settings download is immediate and complete for the account; a formal request may still be logged for the record.
3. Check for legal hold, active appeal, open moderation case, or another user's dependency. If any exists, pause and document why.
4. Record the operator, request id, scope, date, and backup id in the internal case note.
5. Take a final backup and rehearse on a scratch copy first. On a **local or authorized staging** database only:
   ```powershell
   npm run account:delete -- --email=student@example.test --confirm
   ```
   The command refuses `NODE_ENV=production` and any database URL whose parsed host is not loopback. It:
   - deletes owned builds, uploaded artifacts, contributions, comments, cadence entries, ideas, appeals, portfolios, profiles, OAuth accounts, sessions, consents, notifications, data requests, support cases/notes, email-outbox rows for that address, and verification rows;
   - deletes solely owned studios/projects; shared studios/projects stay with the pseudonymous account so teammates' history is not destroyed;
   - removes the member row and rewrites the user row to `Deleted account` with an `@invalid.local` address, keeping only the opaque id. The id is retained deliberately: the append-only audit hash covers `actorId`, so deleting or re-keying the row would break the chain and destroy tamper evidence;
   - deletes private storage objects best-effort and prints any storage failures as a non-zero result.
6. Delete or revoke external identity links (GitHub installation/OAuth, email provider contact) manually where the provider retains them.
7. Mark the `data_request` completed only after the script exits 0 with an empty `storageFailures` array, with the operator note from step 4. The student receives a confirmation.
8. Verify: login fails, `/api/me/export` returns 401, artifacts return 404, support/portfolio/project pages show no name or contact details, and `verifyAuditChain` still returns `valid: true` with the expected prior count plus the appended `account.deleted` event. Never delete the pseudonymous row or rewrite audit `actorId`; either breaks the chain.

**Production gap:** the shipped CLI intentionally refuses production. Before real student data, provide an audited, production-authorized deletion path with the same behavior and a named operator; do not remove the guard to run it against production.

If any step is ambiguous, stop and escalate. An incomplete deletion is recoverable; an over-deletion is not.

## 9. Observability and operations

- **Health:** `GET /api/health` returns 200 with a DB round-trip, 503 when degraded. Alert on two consecutive failures.
- **Logs:** Vercel function logs. Search for 5xx, auth callback failures, upload rejections, and audit write errors. Do not log passwords, tokens, raw cookies, or full email bodies.
- **Audit:** `/admin/audit` verifies the SHA-256 hash chain. Run after migrations/restores and when investigating corrections.
- **Email:** Resend dashboard for bounces/complaints; the outbox table records queued/sent status. A bounce on the sending domain blocks release.
- **Storage:** monitor bucket growth and failed uploads. Artifacts are private; a public object is an incident.
- **Rate limits:** database-backed global 100/60s and sign-in 10/60s in production. Watch for lockouts on shared campus NAT; raise only with a documented decision.
- **Backups:** verify the schedule and one restore before launch; record the date.

## 10. Security review summary

Verified in code and tests:

- Server-side authorization on builds, artifacts, support cases, admin, notifications, and exports; the proxy checks cookie presence only.
- Build-detail membership includes the submitter; artifact route filters by project **and** user; support-case linking requires the build owner; private evidence needs a specific open case.
- Self-attestation, arbitrary criterion codes, and rescore-after-correction are rejected.
- Upload type/signature/size checks, image re-encode, PDF header check, private storage, no public bucket URL.
- Audit hash chain; corrections itemized and capability-gated; no score-driven suspension.
- GitHub state signed; App JWT RS256; evidence read-only and capped; demo fixtures excluded.
- Email change requires old-address confirmation + new-address verification; account linking is explicit and same-email.
- Sign-in rate limit 10/60s production; global 100/60s.
- Security headers: CSP, HSTS (production), frame denial, nosniff, referrer policy, permissions policy, COOP.
- Secrets are env-only; `.env.local` is ignored. Demo mail is 404 in production.

Known gaps / accepted risks:

- CSP allows inline scripts (Next.js static pages). Nonce-based CSP is post-pilot hardening (D16).
- **Accepted dependency risk (immutable record).** `npm audit` reports 4 moderate aliases of one advisory, `GHSA-67mh-4wv8-2f99` (npm source 1102341, "esbuild enables any website to send any requests to the development server and read the response"): `esbuild@0.18.20`, `@esbuild-kit/core-utils@3.3.2`, `@esbuild-kit/esm-loader@2.6.5`, and `drizzle-kit@0.31.11`. The record is tied to `package-lock.json` SHA-256 `f884dc424c2f7fbcd608aa949ce4f78813251ad5999fe44838cd2cccb962b2e0`. The vulnerable esbuild is pinned by `@esbuild-kit/core-utils` to `~0.18.20`; `drizzle-kit@0.31.11` still loads that legacy chain, so no non-breaking upgrade removes it. Forcing a cross-major override would change how `drizzle.config.ts` is loaded and is not validated. This is tooling-only: `drizzle-kit` is a devDependency and Better Auth peer, there are no `drizzle-kit`, `@esbuild-kit`, or `esbuild` references in `src/` or `.next/server`, and Novara never exposes an esbuild development server. **Accountable owner:** Elijah, product owner (GitHub `@Eli-Mira`). **Expiry/review:** 2027-01-31; re-run `npm audit` and `osv-scanner scan source -r . --config=osv-scanner.toml`, and reopen the decision on any lockfile change, new high/critical advisory, or runtime reachability. **Compensating controls:** loopback-only tooling, no production runtime invocation, CI scanning job uses `npm ci --ignore-scripts`, the checked-in `osv-scanner.toml` package override makes the exception explicit and time-bound, Dependabot cooldown is enabled.
- No external penetration test yet. Required before real student data.
- No institutional student-status verification (D21). The pilot relies on verified email, the 18+ attestation, and operator-confirmed cohort membership; add an institution-backed check before describing the network as verified students.
- No automated scheduled retention job is deployed; the scan/warn CLI is intentional and human-run.
- GitHub App live installation and Resend delivery are not exercised without organization credentials; local fixtures/adapters cover the code paths.
- No formal load test against a production-sized database; the pilot expects a small cohort. Re-baseline before scale.
- Manual screen-reader review (VoiceOver/NVDA) and a real Firefox/Safari device matrix are still human gates. Automated axe and Playwright Firefox/WebKit are evidence, not a replacement.
- Account deletion intentionally keeps the opaque user id and an `@invalid.local` pseudonym so the audit hash chain remains verifiable; audit events are not deleted. This is a documented retention decision, not a claim that every byte is erased.

## 11. Demo data and production safety

```powershell
npm run db:seed
```

- Refuses `NODE_ENV=production`.
- Refuses a database URL that is not localhost/127.0.0.1.
- **Truncates every public table** and reseeds. Never run it against a shared or production database.
- Demo accounts use password `novara2026`. Never create these in production.
- Demo GitHub fixtures have negative installation ids and `metadataJson.demo = true`; scoring excludes them.

Production checklist for demo mode:

- [ ] `NEXT_PUBLIC_DEMO_MODE` is false/unset.
- [ ] `/dev/mail` returns 404.
- [ ] No seeded users with `@novara.dev`.
- [ ] `EMAIL_DRIVER=resend` and a verified domain.
- [ ] `STORAGE_DRIVER=r2`.
- [ ] `DATABASE_URL` is not localhost.

## 12. Local release evidence

Recorded from the release-candidate tree. Re-run before deployment; do not copy these results to a different commit.

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0, 0 errors / 0 warnings |
| Unit + integration | `npm test` | 10 files, 48 tests passed |
| Production build | `npm run build` | exit 0; compiled + typechecked; 36 static pages generated; branded `error` and `not-found` boundaries present |
| Runtime smoke | `next start` + HTTP checks | `/` 200 (49,146 bytes, no public `wander.`); `/api/health` 200 `{"status":"ok","service":"novara"}`; unknown route 404; `/dev/mail` 404 in production; CSP, HSTS, XFO, COOP present |
| Retention scan | `npm run retention:scan` | read-only, 0 candidates on demo data |
| Dependency audit | `npm audit` | 4 moderate, 0 high/critical; all in drizzle-kit's local @esbuild-kit/esbuild chain. Vitest 5.1.2 removed the tinypool criticals. |
| Visual review | Playwright screenshots + HTTP checks | Landing at 1440 and 360 (no horizontal overflow, 0 console errors), settings at 1440, branded 404 at both widths; manual screen-reader and real-device pass still open |
| Browser E2E | `npx playwright test` | 20 tests × Chromium desktop, 360px touch, Firefox, WebKit; 80 passed (2.4m). Includes axe checks, cross-origin rejection, artifact IDOR, support-evidence capability, export scope, deletion request, rate limit |
| Load smoke | `npm run load:smoke` | 200 requests each at concurrency 20: health 330 rps, p95 76.8 ms; `/` 134.7 rps, p95 176.9 ms; 0 errors (local production build, not a capacity test) |
| Backup restore drill | `pg_dump -Fc` → scratch `pg_restore` | Exact counts on 10 tables (`user=8`, `studio=2`, `project=2`, `build=2`, `build_artifact=0`, `build_contribution=5`, `support_case=1`, `audit_event=3`, `score_event=2`, `migrations=3`), 76 validated FKs, audit chain valid with identical head hash |
| Deletion rehearsal | `npm run account:delete -- --email=lina@novara.dev --confirm` on restored scratch | `buildsDeleted=1`, `artifactsDeleted=0`, `storageFailures=[]`; owned build removed; profile/account/session rows 0; pseudonym `Deleted account` with `@invalid.local`; audit chain valid with 4 events |
| Secret scan | `gitleaks dir . --redact` | No leaks (1.04 MB scanned) |
| SAST | `semgrep scan --config p/default` | 248 rules, 124 files, 0 findings. First pass flagged two medium Dependabot cooldown findings; added `cooldown: default-days: 7` to both ecosystems and reran clean |
| Dependency scan | `trivy fs --severity HIGH,CRITICAL` / `osv-scanner` | Trivy 0 high/critical; OSV 1 moderate `GHSA-67mh-4wv8-2f99`; npm audit 4 aliases of the same advisory, 0 high/critical |
| Workflow lint | `actionlint .github/workflows/ci.yml` | exit 0 |

The exact final counts and any changed result belong in the shipping report; this file is the operator's checklist, not a substitute for rerunning on the deployed commit.