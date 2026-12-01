# Novara — human sign-off checklist

Status: **not signed**. This checklist covers the gates that cannot be closed by the coding agent: external provisioning, independent security testing, real assistive-technology use, real-device browser checks, staging authorization, and legal/commercial review. Complete each section on the exact deployed commit and attach the named evidence. Do not mark a box from a code review, a passing automated test, or another person's summary.

Repository: https://github.com/Eli-Mira/novara-sbn (private)  
Release-candidate PR: https://github.com/Eli-Mira/novara-sbn/pull/1  
Owner of this checklist: Elijah, product owner (GitHub `@Eli-Mira`)

## 0. Sign-off record

| Field | Value |
|---|---|
| Commit / image digest | |
| Staging URL | |
| Review date | |
| Product owner | Elijah / `@Eli-Mira` |
| Independent security reviewer | |
| Accessibility reviewer | |
| Operations owner | |
| Privacy / legal reviewer | |
| Decision | approved / approved with conditions / rejected |

A conditional approval must list each condition, its owner, and an expiry. No real student data may be loaded while any section below is incomplete.

## 1. Authorization to use staging

- [ ] The staging environment is separate from production: separate database, separate R2 bucket, separate Resend key/domain or outbox, separate OAuth/GitHub App credentials where applicable.
- [ ] The environment contains only synthetic/demo accounts. No real student names, emails, IDs, transcripts, uploads, or support messages.
- [ ] `NEXT_PUBLIC_DEMO_MODE` is set deliberately. If it is `false`, `/dev/mail` must return 404 and test accounts must be created through the normal flow.
- [ ] Staging is protected from public indexing (`robots`/auth gate/noindex) and is not linked from the public site.
- [ ] The product owner has recorded a time-bounded authorization: environment, URL, test-account list (role, synthetic email), permitted test types, start/end time, and who may access it.
- [ ] The hosting/provider account owner has approved the use and any spend (the pilot target is free tier; no paid plan is authorized by this checklist).
- [ ] A rollback/kill-switch owner and contact are named for the test window.
- [ ] Test artifacts (screenshots, HAR files, reports) are stored in the private evidence location and purged on the recorded date.

**Authorization record:** `STAGING-AUTH-YYYYMMDD` — owner, URL, window, accounts, approved by, date.

## 2. Independent security review / penetration test

Engage a qualified independent reviewer. A source review by another agent, a scanner run, or this checklist is not a substitute.

### Engagement scope

- [ ] Written authorization letter names the staging URL, the commit SHA, the test window, and the permitted accounts.
- [ ] In scope: authentication and session handling; registration and email verification; onboarding/18+ attestation; project membership and invitations; build/artifact authorization (IDOR/BOLA); support cases and evidence access; reviewer/admin capability separation; scoring corrections and appeals; portfolio publication/consent; export scope; deletion request/cancel; rate limits and abuse controls; upload validation and storage privacy; GitHub OAuth/App evidence flow; CSP/security headers; error handling and information disclosure.
- [ ] Explicitly out of scope: production, real student data, denial-of-service/volumetric testing, social engineering, physical access, third-party provider infrastructure, and destructive database operations.
- [ ] Rules of engagement: no data exfiltration beyond the minimum proof; stop and notify on a Critical finding; no public disclosure before remediation; encrypted report delivery; test accounts only; clean up uploaded artifacts.
- [ ] Reviewer supplies: executive summary, finding IDs, severity (CVSS or equivalent), affected endpoint/component, reproduction steps, proof, impact, remediation, and retest status.
- [ ] Critical/High findings are fixed and retested, or have a named owner, compensating control, expiry, and an immutable risk record approved by the product owner.
- [ ] Medium/Low findings are triaged with owners and target dates.
- [ ] Final report and retest letter are attached to the release record and reference the exact commit.

**Reviewer:** ____________________  **Firm/independent:** ____________________  **Dates:** __________  
**Report location:** ____________________  **Retest result:** ____________________

## 3. Manual screen-reader and keyboard review

Automated axe checks and Playwright Firefox/WebKit runs are necessary but not sufficient. Use at least one desktop screen reader and one mobile screen reader where available.

### Assistive technology

- [ ] NVDA (current release) with Firefox on Windows.
- [ ] NVDA with Chrome on Windows (spot-check the highest-risk forms).
- [ ] VoiceOver with Safari on macOS.
- [ ] VoiceOver with Safari on iOS (registration, project, submission, portfolio, export/deletion).
- [ ] Keyboard-only pass with a visible focus indicator; no mouse.
- [ ] Browser zoom 200% and 400% reflow at 1280 px; 360 px viewport without horizontal scrolling.
- [ ] `prefers-reduced-motion: reduce`; no essential information depends on animation.

### Pages and flows to review

| # | Flow | Minimum checks |
|---|---|---|
| 1 | Registration (`/signup`) and sign-in (`/login`) | Field labels and descriptions announced; required/error states associated; password guidance; focus moves to the first error; success/verification message announced |
| 2 | Onboarding (`/onboarding`) | 18+ attestation and school/major fields understandable; no false "verified student" claim; validation errors announced |
| 3 | Discover and idea application (`/discover`, `/ideas/[slug]`) | Card/list semantics; application form labels; owner accept/decline controls named; status changes announced |
| 4 | Project workspace (`/projects/[id]`) | Team/member list semantics; invite/accept/decline; private/public boundaries stated; keyboard access to all actions |
| 5 | Build submission (`/builds/new`) | File input instructions; accepted types/size; upload progress/errors; contribution evidence fields; submit confirmation; focus after upload |
| 6 | Scoring and corrections (`/builds/[id]`, `/how-scoring-works`, `/admin/corrections`) | Score meaning and privacy; correction form itemization; reviewer-only controls; error/confirmation announcements; no color-only meaning |
| 7 | Portfolio (`/portfolio`, `/portfolio/new`, `/portfolio/[slug]`) | Private-by-default state; publication consent; collaborator statement consent; public view has headings, alt text, and readable link names |
| 8 | Support and appeal (`/support/new`, `/support/[id]`) | Case type and evidence linking; private-note boundaries; status updates announced; file upload errors |
| 9 | Export (`/settings`) | Request/download controls named; progress/ready/error states announced; JSON download has a clear filename; scope explained |
| 10 | Deletion request and cancel (`/settings`) | Irreversible-action warning; cooling-off/cancel path; confirmation dialog focus trap and return; no dark pattern; status announced |
| 11 | Admin (`/admin`, `/admin/users`, `/admin/audit`, `/admin/retention`) | Capability-gated actions; table semantics and sortable headers; audit-chain result readable; destructive actions require deliberate confirmation |
| 12 | Error, empty, loading, offline, permission-denied | Branded 404 and error boundary; retry and Support links; no focus loss; offline/network error is announced; unauthorized state does not leak private data |

### Success criteria

- [ ] Every interactive element is reachable in a logical tab order and has a visible focus indicator.
- [ ] Every control has an accessible name; icon-only controls have text alternatives.
- [ ] Headings form a logical outline; landmarks (header/nav/main/footer) are present; the page has one main heading.
- [ ] Form errors are programmatically associated with fields, announced, and focus moves to the error summary/first invalid field.
- [ ] Dynamic updates (upload, score, export ready, case status, dialog) are announced without stealing focus.
- [ ] Dialogs trap focus, close with Escape, and return focus to the trigger.
- [ ] No keyboard trap; skip link works; scrollable tables are reachable by keyboard.
- [ ] Text and essential UI meet WCAG 2.2 AA contrast in the actual rendered theme; focus indicators are not clipped.
- [ ] Images have meaningful alt text or are correctly decorative; PDFs/artifacts have an accessible name and download feedback.
- [ ] At 200% zoom and 360 px, content reflows without loss of information or horizontal page scroll.
- [ ] Reduced motion removes non-essential animation; no flashing content.
- [ ] The reviewer records the AT/browser/OS versions, page, step, expected vs actual, severity, screenshot/recording, and owner for each defect.

**Reviewer:** ____________________  **AT/browser versions:** ____________________  **Date:** __________  
**Blocking defects:** ____________________  **Retest:** ____________________

## 4. Real-device Safari and Firefox checks

Playwright WebKit and Firefox are useful engine checks, not real-device proof. Complete on the named devices or record why a device was unavailable.

- [ ] macOS Safari (current stable): landing → signup → verify/onboarding → discover → project → build upload → portfolio → support/appeal → export → deletion request/cancel.
- [ ] iOS Safari (current stable, physical device): landing, signup, onboarding, project, upload from Photos/Files, portfolio, settings export/deletion warning.
- [ ] Windows Firefox (current stable): the same primary flows, including file upload and download.
- [ ] Android Firefox (current stable) or a named Android browser: landing, signup, project, upload, portfolio, settings.
- [ ] Check cookie/session behavior, redirects after sign-in, OAuth return path, file input behavior, download behavior, and date/time formatting on each device.
- [ ] Check 360 px and a large phone in portrait; no horizontal scroll; tap targets at least 44×44 CSS px where practical.
- [ ] Record device/OS/browser versions, pass/fail, and screenshots of any defect.

**Reviewer:** ____________________  **Devices:** ____________________  **Date:** __________

## 5. External prerequisites and named owners

Every row needs a named person and an evidence link before it is closed. "The product owner" is accountable, but an operations owner must be named for each operational item.

| # | Item | Acceptance evidence | Named owner | Status |
|---|---|---|---|---|
| 1 | GitHub organization for Novara | Org owns OAuth app and GitHub App; student cannot own/revoke org resources | | not started |
| 2 | GitHub OAuth app | Client ID/secret stored in the secret manager; callback `https://<domain>/api/auth/callback/github` verified | | not started |
| 3 | GitHub App | Read-only Contents/Pull requests/Actions/Metadata; installed on selected repos only; callback verified; webhook secret set | | not started |
| 4 | Resend + verified domain | SPF/DKIM verified; test verification/reset delivered; `EMAIL_FROM` uses the domain; bounce/complaint owner named | | not started |
| 5 | Managed Postgres 16 | TLS; least-privilege runtime role; PITR/backup enabled; connection limit ≥ 10; restore tested | | not started |
| 6 | Private R2 bucket | Private bucket; lifecycle/versioning; scoped credentials; no public URL; upload/delete tested | | not started |
| 7 | Hosting project | Node 24.x; production env set; domain/TLS verified; deployment protection does not block public pages | | not started |
| 8 | Domain and TLS | HTTPS; `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` exactly match; HSTS present | | not started |
| 9 | Monitoring and alerts | 5xx and health-failure alert to a named on-call; no PII in payloads; test alert received | | not started |
| 10 | Privacy notice, terms, support inbox | Named privacy/legal reviewer; published terms/privacy; working support address; data-request process | | not started |
| 11 | Retention/deletion operator | Named operator trained on `RELEASE.md` §8; production-authorized deletion path approved and tested | | not started |
| 12 | Independent security review | Signed report + retest letter for the deployed commit | | not started |
| 13 | Cohort verification owner | Named operator confirms adult student status out-of-band; no IDs/transcripts stored | | not started |
| 14 | Secrets and ownership | Secret manager access limited; break-glass owner; no shared personal credentials; rotation dates recorded | | not started |
| 15 | Commercial/free-tier review | Current provider limits, privacy terms, and commercial conditions checked; no paid plan enabled without approval | | not started |

## 6. Go/no-go

- [ ] All Critical/High security findings closed or formally risk-accepted with owner, control, expiry, and immutable record.
- [ ] All accessibility blockers closed; no unresolved keyboard trap, focus loss, unlabeled control, or contrast failure on a primary flow.
- [ ] Real Safari/Firefox checks pass on the deployed commit.
- [ ] The production-authorized deletion path and export scope are verified, with the production guard handled by an approved operator procedure (not by removing the local guard).
- [ ] Backup restore has been performed against the production-like database, counts and audit chain match, and the restore time is recorded.
- [ ] Post-deployment authorization, artifact-access, support-case, GitHub-revocation, export/deletion, and rate-limit suites have run against the deployed origin.
- [ ] No demo mode, demo accounts, localhost DB, local storage, or unverified sender is present.
- [ ] Rollback owner, backup id, and incident contact are recorded.
- [ ] The product owner signs the decision below.

**Decision:** approved / approved with conditions / rejected  
**Conditions and expiry:** ________________________________________________  
**Product owner signature/date:** ________________________________________  
**Operations owner signature/date:** _____________________________________
