# Novara — Student Builder Network

A student-builder network for finding collaborators, shipping small things, and proving individual contribution with evidence. Accounts are email-verified; institutional student status is not verified in the pilot (D21). This repository is the internal SBN application; Foundry's original backend/frontend remain frozen as migration references.

**Pilot boundary:** single tenant, adults 18+, demo data only. No production accounts, billing, or real student data are created by this repository.

## What is here

- **Discover** public studios and open idea briefs; apply with a short note a person reads.
- **Teams** accept or decline applications, create projects, tasks, comments, and cadence check-ins.
- **Builds** attach a repo/demo, screenshots, documentation, and individual contribution evidence.
- **Rubric scoring** is deterministic, itemized, versioned, and audited. Scores are private by default.
- **Support and appeals** are human workflows. No score can suspend, remove, down-rank, or publicly shame a student.
- **Portfolios** are unlisted by default, revocable, and shareable by link.
- **GitHub evidence** is a separate read-only consent, capped at 10 supporting base points, never raw commit/LOC scoring.

## Stack

Next.js 16.4.6 (App Router), React 19.3.1, Tailwind CSS 4.3.5, shadcn-style components, Better Auth 1.7.29, Drizzle ORM 0.45.4, PostgreSQL 16, Vitest, Playwright, axe-core.

## Local setup

Prerequisites: Node 24.x, npm, Docker Desktop.

```powershell
cd "C:\path\to\Foundry\sbn"
npm install
docker run --name sbn-postgres -e POSTGRES_PASSWORD=sbn -e POSTGRES_DB=sbn -p 55432:5432 -d postgres:16-alpine
Copy-Item .env.example .env.local
# Edit .env.local: set BETTER_AUTH_SECRET and IP_HASH_SECRET to long random values.
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://localhost:3000`. On Windows use `localhost`, not `127.0.0.1`: Next dev's origin check returns 401 for the latter in this setup.

> The app scripts use webpack because the native Next SWC binding is broken on this Windows machine. On Linux/macOS, `next dev` without `--webpack` is fine.

### Demo accounts

Password for all seeded accounts: `novara2026`.

| Email | Role |
|---|---|
| admin@novara.dev | Product owner (Mira) |
| lina@novara.dev | Student, StudyBuddy lead |
| omar@novara.dev | Student, StudyBuddy member |
| youssef@novara.dev | Student, Orbit Handoff lead |
| nour@novara.dev | Student, support capability |
| salma@novara.dev | Mentor, moderation capability |
| karim@novara.dev, tarek@novara.dev | Students |

The local mail outbox is at `/dev/mail` when `NEXT_PUBLIC_DEMO_MODE=true` and `NODE_ENV !== "production"`.

## Commands

```powershell
npm run dev              # next dev --webpack
npm run build            # next build --webpack
npm start                # serve the production build
npm run typecheck        # tsc --noEmit
npm run lint             # eslint .
npm test                 # Vitest unit + integration
npm run e2e              # Playwright: Chromium desktop + 360px touch, Firefox, WebKit
npm run db:generate      # Drizzle migration from schema
npm run db:migrate       # apply migrations
npm run db:seed          # local demo seed; refuses non-local DBs
npm run retention:scan   # read-only 24-month scan, 30 days before the deadline
npm run retention:warn   # sends/records 30-day warnings; requires explicit apply
npm run release:check    # validates production env; run with production variables
npm run load:smoke       # 200 requests/path at concurrency 20; not a capacity test
```

Integration tests require the local Postgres container and seeded data. The seed truncates public tables, so never point it at a real database.

## Documentation

- `DECISIONS.md` — D1–D23, the safe defaults and accepted-risk decisions chosen for the pilot.
- `RELEASE.md` — deployment, backup/restore, rollback, retention/deletion runbook, release evidence.
- `RELEASE_BLOCKERS.md` — the ten release blockers, status, evidence, owner, and next action.
- `HUMAN_SIGNOFF.md` — staging authorization, pentest scope, screen-reader script, real-device checks, and external prerequisites.
- `.github/workflows/ci.yml` — typecheck, lint, tests, build, secret/dependency scans, and browser jobs.
- `../docs/SBN_SLICE_0.md` — original capability map, permission matrix, ERD, threat model, rubric.
- `/transparency` — the live rubric and scoring explanation, generated from code.

## Privacy and safety promises

- Scores are private by default. Teammates see aggregate contribution only after opting in.
- A student can export or request deletion from settings. Deletion is a human-reviewed runbook, never a status button or an automatic job.
- GitHub login and repository evidence are separate consents.
- Inactivity produces a warning, then a human review. Nothing is deleted by a cron job.
- The pilot is for adults 18+ and uses demo data. Do not enable demo mode in production.

## Troubleshooting

- **Port 55432 busy:** stop the existing `sbn-postgres` container or change `DATABASE_URL` and the Docker port together.
- **Sign-in returns 401:** use `http://localhost:3000`.
- **Typecheck sees missing `.next/dev/types`:** stop the dev server and remove `.next`, then rerun. A production build and a running dev server share that directory.
- **Playwright browser missing:** `npx playwright install chromium firefox webkit`.