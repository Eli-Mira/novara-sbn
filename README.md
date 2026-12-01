# Novara

Novara is a student builder network. Students find people to build with, ship small projects, and leave a record of who actually did what.

This repository is the pilot release candidate. It is private, runs on demo data, and is not ready for real student data or production traffic. The old Foundry app lives outside this repository and stays frozen.

## Why it exists

Most student projects stall between "we should build something" and "who is doing what". Novara makes that handoff concrete: a short brief, a team, tasks people can see, evidence of the work, and a portfolio that does not turn collaboration into a leaderboard.

## What you can do

- **Discover.** Browse public studios and open idea briefs. Apply with a short note that a person reads.
- **Build a team.** Leads accept or decline applications, then create projects, tasks, comments, and weekly check-ins.
- **Ship a build.** Attach a repo or demo, screenshots, documentation, and individual contribution evidence.
- **See the score.** Rubric scoring is deterministic, itemized, versioned, and audited. Scores are private by default.
- **Ask for help.** Support cases and score appeals are human workflows. No score can suspend, remove, down-rank, or publicly shame a student.
- **Show the work.** Portfolios are unlisted by default, revocable, and shareable by link. GitHub evidence is a separate read-only consent, capped at 10 supporting base points, never raw commit or LOC scoring.

## Status

- Private pilot release candidate. Not deployed, not production-ready, and not authorized for real student data.
- Accounts are email-verified with an 18+ attestation. School and major are self-declared. Novara does not verify student IDs or transcripts in the pilot.
- Demo mode is for local use only. Never enable it in production.
- Production remains blocked by external provisioning, an independent penetration test, manual accessibility checks, and a post-deployment verification run. The current list is in [`RELEASE_BLOCKERS.md`](RELEASE_BLOCKERS.md).

## Stack

Next.js 16.4.6 (App Router), React 19.3.1, Tailwind CSS 4.3.5, Better Auth 1.7.29, Drizzle ORM 0.45.4, PostgreSQL 16, Vitest, Playwright, and axe-core.

## Run it locally

You need Node 24.x, npm, and Docker Desktop.

```powershell
git clone https://github.com/Eli-Mira/novara-sbn.git
cd novara-sbn
npm ci
docker run --name novara-postgres -e POSTGRES_PASSWORD=sbn -e POSTGRES_DB=sbn -p 55432:5432 -d postgres:16-alpine
Copy-Item .env.example .env.local
# Set BETTER_AUTH_SECRET and IP_HASH_SECRET to long random values.
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.

On macOS or Linux, use `cp .env.example .env.local` instead of `Copy-Item`. If the Docker container already exists, run `docker start novara-postgres`.

On Windows, the app scripts use webpack because the native Next SWC binding is broken in this setup. On Linux and macOS, `next dev` works without the extra flag.

### Demo accounts

The seeded password is `novara2026`.

| Email | Role |
|---|---|
| `admin@novara.dev` | Product owner |
| `lina@novara.dev` | Student, StudyBuddy lead |
| `omar@novara.dev` | Student, StudyBuddy member |
| `youssef@novara.dev` | Student, Orbit Handoff lead |
| `nour@novara.dev` | Student, support capability |
| `salma@novara.dev` | Mentor, moderation capability |
| `karim@novara.dev`, `tarek@novara.dev` | Students |

The local mail outbox is at `/dev/mail` when `NEXT_PUBLIC_DEMO_MODE=true` and `NODE_ENV` is not `production`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app with webpack |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run lint` | Run ESLint |
| `npm test` | Vitest unit and integration tests |
| `npm run e2e` | Playwright: Chromium desktop, 360px touch, Firefox, and WebKit |
| `npm run db:generate` | Generate a Drizzle migration from the schema |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Seed the local demo database; refuses non-local databases |
| `npm run retention:scan` | Read-only retention scan; reports accounts 30 days before the deadline |
| `npm run retention:warn` | Send and record 30-day warnings; requires explicit apply |
| `npm run release:check` | Validate production environment variables |
| `npm run load:smoke` | 200 requests per path at concurrency 20; not a capacity test |

Integration tests need the local Postgres container and seeded data. The seed truncates public tables, so never point it at a real database.

## How it fits together

- The app uses Next.js App Router with server components, route handlers, and server actions.
- Postgres is the source of truth. Drizzle owns the schema and migrations.
- Better Auth handles email/password sessions, verification, email changes, and optional GitHub linking.
- Background work uses Postgres row locks with `FOR UPDATE SKIP LOCKED` and `after()` so requests do not wait on email or storage jobs.
- Uploads go to `.data/uploads` locally or a private R2 bucket in production. Email goes to a local outbox or Resend.

## Documentation

| Document | What it covers |
|---|---|
| [`DECISIONS.md`](DECISIONS.md) | D1–D23: the defaults and accepted risks behind the pilot |
| [`RELEASE.md`](RELEASE.md) | Deployment, backup and restore, rollback, retention, deletion, and release evidence |
| [`RELEASE_BLOCKERS.md`](RELEASE_BLOCKERS.md) | The ten release blockers with status, evidence, owner, and next action |
| [`HUMAN_SIGNOFF.md`](HUMAN_SIGNOFF.md) | Staging authorization, pentest scope, screen-reader script, real-device checks, and external prerequisites |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Typecheck, lint, tests, build, secret and dependency scans, and browser jobs |

The public scoring explanation is rendered from code at `/transparency`.

## Privacy and safety

- Scores stay private by default. Teammates see aggregate contribution only after opting in.
- A student can export their data or request deletion from settings. Deletion is a human-reviewed runbook, never a status button or an automatic job.
- GitHub login and repository evidence are separate consents.
- Inactivity produces a warning, then a human review. No cron job deletes an account.
- The pilot is for adults 18+ and uses demo data.

## Troubleshooting

- **Port 55432 is busy.** Stop the existing Postgres container or change `DATABASE_URL` and the Docker port together.
- **Sign-in returns 401.** Use `http://localhost:3000`, not `127.0.0.1`.
- **Typecheck cannot find `.next/dev/types`.** Stop the dev server, remove `.next`, and run the check again. A production build and a running dev server share that directory.
- **Playwright cannot find a browser.** Run `npx playwright install chromium firefox webkit`.
