# Novara — release-blocker index

One source of truth for the ten blockers in the product-owner release decision. Updated for the private `novara-sbn` repository. **This index does not authorize production deployment or real student data.** Statuses:

- **closed** — evidence exists on the named commit; no further action for the pilot gate.
- **autonomous-remaining** — work the coding agent can still do without external accounts or human review.
- **owner-action** — requires the product owner or a named operations owner to provision, approve, or decide.
- **human-only** — requires a human reviewer, real device, or independent third party.

Repository: https://github.com/Eli-Mira/novara-sbn (private)  
Release-candidate PR: https://github.com/Eli-Mira/novara-sbn/pull/1  
CI workflow: https://github.com/Eli-Mira/novara-sbn/actions/workflows/ci.yml  
Evidence baseline: `RELEASE.md` §12, the PR checks, and the final local gate.  
Human checklist: `HUMAN_SIGNOFF.md`.

## Status table

| # | Blocker | Status | Evidence | Owner | Single next action |
|---|---|---|---|---|---|
| 1 | Complete the Novara public-brand migration | **closed** | `RELEASE.md` §12 runtime smoke: landing 200, no public `wander.`, health service `novara`; source/metadata/legal scan in the final gate; repository README and release docs use Novara | Elijah (`@Eli-Mira`) | None for the pilot; keep `wander.` internal-only |
| 2 | Provision and verify external prerequisites, with named operations owners | **owner-action** | `RELEASE.md` §2 lists all 13 prerequisites; none are provisioned (no production DB, R2, Resend, OAuth, GitHub App, hosting, monitoring, or domain) | Unassigned operations owner; Elijah accountable | Name one operations owner and provision the §2 table in a staging account; record acceptance evidence in `HUMAN_SIGNOFF.md` §5 |
| 3 | Successful backup/restore drill against a scratch database | **closed** | `RELEASE.md` §12: exact 10-table counts, 76 validated FKs, audit chain valid with identical head; scratch DB dropped | Elijah | Repeat against the managed Postgres/PITR backup before real-student onboarding |
| 4 | End-to-end export and deletion rehearsal | **closed** | `RELEASE.md` §12: export schema tested; deletion produced `buildsDeleted=1`, `artifactsDeleted=0`, `storageFailures=[]`, pseudonym `Deleted account`/`@invalid.local`, audit chain valid with 4 events | Elijah | Production-authorized deletion path remains part of blocker 10; do not remove the local/production guard |
| 5 | Authorized independent security review / penetration test | **human-only** | `RELEASE.md` §10 records “No external penetration test yet”; local source review and scanners are not an external pentest | Independent reviewer (to be engaged); Elijah accountable | Execute `HUMAN_SIGNOFF.md` §2 against staging; attach signed report and retest letter |
| 6 | Firefox/Safari plus manual screen-reader review | **human-only** | Automated Firefox + WebKit + 360 px: 80 Playwright tests (`RELEASE.md` §12); no manual screen-reader or physical-device sign-off | Named accessibility reviewer; Elijah accountable | Execute `HUMAN_SIGNOFF.md` §§3–4 on the deployed commit; record AT/browser/device versions and defects |
| 7 | Remote CI per PR: typecheck, lint, tests, build, E2E, secret scan, dependency scan, actionlint, security checks | **closed** | GitHub Actions run on PR #1 (six jobs green, including Chromium/Firefox/WebKit/mobile E2E); workflow at `.github/workflows/ci.yml`; exact run URL in the release report; local actionlint exit 0 | Elijah | Keep branch protection required checks enabled; rerun on every PR |
| 8 | Reassess four moderate `drizzle-kit`/`esbuild` findings against the shipping lockfile | **closed** | D23 in `DECISIONS.md`; `RELEASE.md` §10 immutable record; lockfile SHA-256 `f884dc424c2f7fbcd608aa949ce4f78813251ad5999fe44838cd2cccb962b2e0`; `osv-scanner.toml` accepted-risk override; npm audit 4 aliases, 0 high/critical | Elijah (product owner) | Recheck `npm audit`/OSV and the lockfile by 2027-01-31; reopen on lockfile change or runtime reachability |
| 9 | Re-check free-tier limits, privacy terms, commercial conditions | **owner-action** | `RELEASE.md` §2 free-tier warning; privacy/terms copy exists; no provider accounts or commercial terms have been reviewed | Elijah + privacy/legal reviewer (to be named) | Complete `HUMAN_SIGNOFF.md` §5 rows 4, 5, 10, 15; record current provider limits and approvals |
| 10 | Full post-deployment authorization, artifact-access, support-case, GitHub-revocation, rate-limit suite | **owner-action** | Local suites pass in 48 Vitest + 80 Playwright tests; no deployed origin exists, so post-deployment cases have not run | Elijah + on-call operations owner (to be named) | Deploy to authorized staging and run the post-deploy suite in `RELEASE.md` §5 against the deployed commit; record evidence |

## What is already closed autonomously

- Private repository with `sbn/` as root, fresh history: https://github.com/Eli-Mira/novara-sbn
- Real GitHub Actions run on PR #1, visible at https://github.com/Eli-Mira/novara-sbn/actions/workflows/ci.yml; the exact run URL is in the release report.
- Dependency risk acceptance: D23 and `RELEASE.md` §10, tied to the lockfile hash.
- Final local gate: typecheck, lint, 48 Vitest, production build, 80 Playwright, load smoke, health/header probes, retention scan, `release:check`, Gitleaks, Semgrep, Trivy, OSV/npm audit, actionlint.
- Human execution script: `HUMAN_SIGNOFF.md`.

## What remains conditional

The release is a **conditional pilot release candidate**. It is not shipped, not production-ready, not authorized for real student data, and not institution-verified. Closing every autonomous item does not close the owner-action and human-only rows above. Production deployment stays blocked until those rows are evidenced on the deployed commit.
