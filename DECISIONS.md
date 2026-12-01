# Decisions — Novara (Student Builder Network)

Status: accepted for the demo-data pilot. Each decision records the safest reversible default chosen when the brief left a detail open. Changing one requires a new entry, not a silent edit.

**Public brand:** Novara. “Student Builder Network” and “SBN” are internal/descriptive only. “wander.” remains the internal name of the light-cosmic design direction, never public product copy.

## D1 — New app root; Foundry stays frozen

- **Decision:** Build Novara (internal app root `sbn`) in `Foundry/sbn`. The existing `Foundry/backend` and `Foundry/frontend` are read-only migration references.
- **Why:** Keeps a working product untouched while the new data model and auth boundary are proven.
- **Reversible?** Yes. The directory can be lifted into its own repository.

## D2 — Better Auth is the only identity system

- **Decision:** Email/password plus Google and GitHub OAuth through Better Auth. Sessions are HTTP-only cookies. No FastAPI auth, JWT, or localStorage session.
- **Why:** One account, one session model, one verification and reset path.
- **Details:** Account linking is explicit: `disableImplicitLinking`, no trusted providers, same verified email required, and a recorded consent intent before `linkSocial`.
- **Reversible?** Costly after accounts exist; provider list can change without changing the session model.

## D3 — Postgres jobs before Redis

- **Decision:** A durable job table using `FOR UPDATE SKIP LOCKED` and Next.js `after()` for deferred work. No Redis in the pilot.
- **Why:** One datastore, transactional enqueue, easy local reproduction.
- **Limit:** This is not a general-purpose queue. If job volume or latency outgrows it, add a worker and keep the same table as the source of truth.

## D4 — Scores private by default; sharing is opt-in

- **Decision:** Build scores are visible to the builder, project collaborators, and capability holders with a specific support/appeal/moderation case. Portfolio and team aggregates require explicit publication/share actions.
- **Why:** The product is evidence for growth, not a public ranking.
- **Reversible?** Yes, per build/portfolio.

## D5 — Product owner publishes the rubric; admins apply it

- **Decision:** Only a product owner publishes a rubric version. Admins can apply an active version and make evidence-backed corrections where their capability allows. Routine scoring is automatic and audited.
- **Why:** Separates rubric governance from case work and prevents an admin from inventing weights.
- **Details:** Corrections are itemized, ≤ ±10 points by `score.correct`; larger or frequent corrections need a different human with `score.correct.approve`. Every change writes an immutable audit event.
- **Reversible?** Governance change only.

## D6 — No score can punish a student

- **Decision:** A score never automatically suspends, terminates, removes, publicly shames, or down-ranks a student. There is no punitive automation. Support and improvement are human workflows.
- **Why:** This is the product's ethical boundary, not a feature toggle.
- **Enforcement:** No code path connects a score event to account status or visibility. Admin retention controls cannot be triggered by a score. The footer and privacy copy state the promise.

## D7 — Light cosmic visual direction

- **Decision:** Use the accepted `wander. — a daydream of planets` internal design direction (not the public brand): warm light surfaces, orbital motifs, soft pastels, system-ui, WCAG AA contrast, reduced-motion support. Landing H1 remains “Find your people. Ship something real.”
- **Why:** The brief explicitly replaces Foundry's dark-luxury look for this product. The public wordmark and all public copy use Novara.
- **Reversible?** Visual only.

## D8 — Two-step email change

- **Decision:** Changing email requires confirmation from the old address and verification of the new address. No account is silently moved.
- **Why:** Prevents an attacker with a live session from taking over the recovery address.
- **Implementation:** Better Auth `user.changeEmail` is enabled; the old address receives a confirmation link, then the new address receives verification.

## D9 — GitHub sign-in and repository evidence are separate consents

- **Decision:** OAuth login and read-only repository evidence are independent. A student can sign in with GitHub without granting repository access, and can revoke evidence consent without unlinking login.
- **Why:** Login convenience must not become blanket code access.
- **Details:** Evidence uses a GitHub App installation scoped to chosen repositories. We read PR titles/links/authors and check conclusions. We never score raw commit counts or lines of code. GitHub evidence is capped at 10 base points. Demo fixtures use negative installation ids and `metadataJson.demo = true` and are excluded from scoring.

## D10 — Local storage by default, R2 when configured

- **Decision:** `STORAGE_DRIVER=local` for development and tests; R2 (S3-compatible, private bucket) when credentials exist.
- **Why:** The pilot must run with no paid account, while keeping one adapter boundary for production.
- **Details:** Uploads are limited to 8 MB, validated by type and signature, raster images re-encoded to WebP, PDFs checked for the `%PDF` header, and served only through an authorization-checked route.

## D11 — Retention is a warning and a human review, never a purge

- **Decision:** 24 months of inactivity triggers a 30-day warning, then a human review. `retention:scan` is read-only by default. `retention:warn` requires `--apply` and only records a warning; it never deletes. Account deletion is an operator runbook step after a verified request and cooling-off period.
- **Why:** A dormant student must not lose a portfolio because a cron job ran.
- **Details:** `retention_action` records the warning. `data_request` tracks export/deletion requests. Deletion cannot be marked `completed` in the admin UI; it stops at `ready_for_operator`.

## D12 — Single-tenant, adults only, demo data for the pilot

- **Decision:** One organization, 18+ users, and seeded demo data. No real student data in the pilot environment.
- **Why:** Avoids multi-tenant isolation and minors' data obligations before they are designed.
- **Reversible?** Requires a tenancy and age-assurance design first.

## D13 — Portfolios unlisted by default

- **Decision:** A new portfolio is unlisted: reachable by link, `noindex`, and revocable. Public visibility is an explicit student action. Team aggregate scores are opt-in.
- **Why:** A portfolio is the student's story, not a default public record.

## D14 — Demo features are fenced by environment

- **Decision:** Demo seeding refuses production and non-local databases. The mail outbox returns 404 when `NODE_ENV=production` or demo mode is off. Demo GitHub fixtures are excluded from scoring.
- **Why:** A convenient local fixture must not become a production data leak.
- **Release rule:** `NEXT_PUBLIC_DEMO_MODE` must be `false` (or unset) in production, and `EMAIL_DRIVER=resend` with a verified domain.

## D15 — No automatic account deletion

- **Decision:** Deletion requests are reviewed by a person, require identity and cooling-off checks, and are executed through the runbook in `RELEASE.md`. No status button deletes an account.
- **Why:** Irreversible action plus a student's work is a high-harm combination.

## D16 — Conservative security headers, CSP hardening tracked

- **Decision:** Ship HSTS in production, frame denial, nosniff, strict referrer policy, permissions policy, COOP, and a CSP that blocks external scripts/objects/frames. Inline scripts are allowed because Next.js static pages need them; a nonce-based CSP is a post-pilot hardening item.
- **Why:** Avoid breaking static rendering while still removing the most dangerous injection surface.
- **Follow-up:** Move to nonce-based CSP with dynamic rendering or hash-based static output before opening to a wider audience.

## D17 — Explicit sign-in rate limit

- **Decision:** `/sign-in/email` allows 10 attempts per 60 seconds in production and 20 in non-production, within a global 100/60s limit.
- **Why:** Better Auth's default of 3/60s broke legitimate E2E flows and was too blunt for shared campus networks; 20 in dev keeps tests honest while production stays tight.

## D18 — Local Postgres in Docker

- **Decision:** `postgres:16-alpine`, container `sbn-postgres`, host port 55432, database `sbn`, local password `sbn`.
- **Why:** Reproducible without touching a system Postgres install. Production uses Neon (or any managed Postgres 16) with TLS and a restricted role.

## D19 — Public discovery, private execution

- **Decision:** Landing, discover, idea briefs, trust pages, and public portfolios are readable without an account. Applying, projects, builds, scores, support, settings, notifications, and admin require a session; authorization is enforced server-side, never by the proxy alone.
- **Why:** Students should be able to look around before joining; private work stays private.

## D20 — Browser support and responsive baseline

- **Decision:** Chromium desktop and a 360 px touch viewport are the tested baseline. Layouts must not overflow horizontally and scrollable tables must be keyboard-focusable. Reduced-motion preference disables decorative animation.
- **Why:** The pilot is a web app for students on ordinary phones and laptops.

## D21 — Student status in the demo-data pilot

- **Decision:** Account verification means a verified email address plus the 18+ attestation. School and major are self-declared profile fields. The pilot does not collect student IDs or transcripts. The operator confirms cohort membership out-of-band before inviting someone.
- **Why:** Uploading identity documents would create a high-risk PII store before there is a verification provider, privacy review, or retention process for it. The pilot uses demo data, so institutional verification adds risk without adding safety.
- **Before a wider launch:** Add an institution-backed verification or invite-code issuer, with a privacy review and a deletion path for any supporting document. Do not call the network "verified students" in public copy until that exists.

## D22 — Browser and assistive-technology release gate

- **Decision:** Extend the D20 baseline: Chromium, Firefox, and WebKit (Safari engine) must pass the primary registration, project, submission, scoring, portfolio, appeal, export, and deletion flows. Keyboard-only traversal, visible focus, reduced motion, and an accessibility-tree check are automated. A named human must complete a manual screen-reader review before real-student onboarding.
- **Why:** One engine is not browser support, and automated axe checks do not prove a usable screen-reader experience.
- **Release rule:** Any engine or assistive-technology blocker is recorded in `RELEASE.md` with an owner and is not waived by a passing Chromium run.

## D23 — Accepted dev-tooling advisory in the drizzle-kit loader

- **Decision:** Accept the one moderate advisory `GHSA-67mh-4wv8-2f99` (npm source 1102341), which npm reports as four aliases: `esbuild@0.18.20`, `@esbuild-kit/core-utils@3.3.2`, `@esbuild-kit/esm-loader@2.6.5`, and `drizzle-kit@0.31.11`.
- **Exact artifact:** `package-lock.json` SHA-256 `f884dc424c2f7fbcd608aa949ce4f78813251ad5999fe44838cd2cccb962b2e0` (no spaces). This record is tied to that lockfile; a lockfile change reopens the review.
- **Why no safe remediation:** The vulnerable esbuild copy is pinned by `@esbuild-kit/core-utils@3.3.2` to `~0.18.20`. `drizzle-kit@0.31.11` uses a separate, fixed esbuild `^0.25.4` for its own work but still loads the legacy `@esbuild-kit/esm-loader` chain. No non-breaking drizzle-kit release removes that chain. Forcing an override across a major esbuild range would change a tool used to load `drizzle.config.ts` and is not validated; a blind `npm audit fix --force` is not acceptable for a release lockfile.
- **Why it is not a deployed-runtime issue:** `drizzle-kit` is a devDependency and a peer of Better Auth; it is used only by local migration/config tooling. There are no `drizzle-kit`, `@esbuild-kit`, or `esbuild` references under `src/` or `.next/server` on the shipping build. The advisory concerns an esbuild development server accepting cross-origin requests; Novara does not run an esbuild server, and Next serves the production app.
- **Accountable owner:** Elijah, product owner (GitHub `@Eli-Mira`).
- **Expiry / review:** 2027-01-31. Before that date, re-run `npm audit`, OSV with `osv-scanner.toml`, and review the drizzle-kit dependency chain. Any newly disclosed high/critical issue, a lockfile change, or a reachable runtime path reopens the decision immediately.
- **Compensating controls:** migration/config tooling runs on loopback only and is never exposed; production deploys do not invoke drizzle-kit at runtime; CI's dependency job installs with `--ignore-scripts`; the OSV job uses the checked-in package override with this expiry, so the accepted advisory is visible rather than silently ignored; Dependabot cooldown is enabled.
- **Immutable record:** the full finding IDs, lock hash, affected paths, owner, expiry, and compensating controls are repeated in `RELEASE.md` section 10. Changing this acceptance requires a new decision entry, not an edit to hide the prior one.