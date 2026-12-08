# TrustVault

A secure document-sharing app. Owners upload files, share them with specific
people at **view** or **download** level, and revoke access instantly. Every
security-relevant action goes into an append-only, hash-chained audit log.

**Live app:** https://trustvallet.vercel.app

Built with Next.js 16 (App Router, TypeScript), PostgreSQL on Neon via `pg`
with plain SQL migrations, and Vercel.

## Features

- Sign up, log in, log out; sessions stored server-side
- Upload files (up to 4 MB), private by default
- Share with another user as **View only** or **Can download**
- Revoke access: the next request is refused, including old links
- My documents / Shared with me pages
- Audit log for every login, upload, share, revoke, view, download, delete and refused attempt, with a hash-chain check

## Run it locally

Needs **Node.js 20.12+** and a PostgreSQL database (a free Neon project works).

```bash
npm install
cp .env.example .env        # then paste your database URLs into .env
npm run db:migrate          # creates tables, triggers and the audit log
npm run dev                 # http://localhost:3000
```

`.env`:

```
DATABASE_URL=postgresql://...-pooler...neon.tech/neondb?sslmode=verify-full   # pooled
DIRECT_URL=postgresql://...neon.tech/neondb?sslmode=verify-full               # direct, for migrations
```

Make an account an admin (from your own machine, never through the website):

```bash
npm run make-admin -- you@example.com
```

## Deploy to Vercel

1. Push the repo to GitHub.
2. In Vercel: **Add New → Project**, import the repo.
3. Add the environment variables `DATABASE_URL` and `DIRECT_URL` (Production and Preview).
4. Deploy. Vercel runs `npm run vercel-build`, which applies new migrations and then builds.

## Tests

The tests talk to a real running app over HTTP, like a tester would. Use a
**separate test database** so test users don't mix with real ones.

```bash
# .env.test
DATABASE_URL=postgresql://...your test database...

# terminal 1: build and start the app against the test database
npm run db:migrate          # with the test DATABASE_URL
npm run build
npm run start:test          # http://localhost:3100

# terminal 2
npm test
```

| File | Guarantee |
| --- | --- |
| `tests/g1-access.test.ts` | G1: no access to documents you were not given |
| `tests/g2-revoke.test.ts` | G2: revoke works on the very next request |
| `tests/g3-levels.test.ts` | G3: view-only cannot download |
| `tests/g4-owner.test.ts` | G4: only the owner can share, revoke, delete |
| `tests/g5-audit.test.ts` | G5: one entry per action, no edits, chain verifies |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run db:migrate` | Applies new files in `migrations/` in order |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm test` | Test suite (app must be running, see above) |
| `npm run vercel-build` | Migrate, then build (Vercel runs this) |

## Project layout

```
app/                 pages and API routes
  api/auth/          signup, login, logout, me
  api/documents/     upload, list, view, download, share, revoke, delete, audit
  api/audit/         audit list and hash-chain verify
components/          React components
lib/
  authorize.ts       THE access check used by every document route
  session.ts         server-side sessions
  audit.ts           writing audit entries
  audit-read.ts      reading entries and verifying the hash chain
migrations/          numbered SQL migrations (triggers make audit_log append-only)
scripts/             migrate, make-admin
tests/               end-to-end security tests
```

See [THREATS.md](THREATS.md) for the threat model and [PROMPTS.md](PROMPTS.md) for how AI was used.
