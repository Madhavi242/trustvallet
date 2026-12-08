# PROMPTS.md — working with AI

I built TrustVault with an AI assistant (Claude). This file records where the AI
was wrong, incomplete or unclear, how the problem showed up, and what was done
about it. Entries are in the order they happened.

<!-- DRAFT: every entry below is a real event from the build. Before submitting,
     read each one, rewrite it in your own words, and delete anything you don't
     remember or can't explain. Delete this comment too. -->

## 1. A deprecated CSRF package
**What I asked:** A stack and security plan for TrustVault.
**What the AI gave:** It suggested the `csurf` package for CSRF protection.
**What was wrong:** `csurf` is deprecated and unmaintained.
**What we did:** Dropped it. Every request that changes something must carry our own `Origin` header, cookies are `SameSite=Lax`, and JSON endpoints require `Content-Type: application/json` (`lib/http.ts`). Test: T4 sends a request from a fake origin and expects 403.

## 2. The plan was written for the wrong Next.js version
**What the AI gave:** A plan for Next.js 15 with Prisma.
**What was wrong:** `create-next-app` installed **Next.js 16**, which turns on Cache Components by default. The generated `AGENTS.md` warned that APIs differ from what an AI expects.
**What we did:** Read the docs bundled in `node_modules/next/dist/docs`. Turned Cache Components off, because every page depends on the logged-in user and nothing private should ever be cached. Used plain SQL with `pg` and numbered migration files instead of Prisma, so every query is visible and easy to explain.

## 3. Google Fonts broke the build
**What the AI gave:** `next/font/google` for the fonts.
**What was wrong:** The build failed with "Failed to fetch Inter from Google Fonts" on a machine without access to Google.
**What we did:** Switched to the `@fontsource` npm packages, so fonts are bundled and the build never needs the network.

## 4. Failed logins blamed the wrong person
**What the AI gave:** On a failed login, the audit row put the account owner's id in `actor_id`.
**What was wrong:** The actor of a failed login is whoever typed the password, not the owner. The log would have shown the owner as the actor.
**How it was found:** Reading the audit rows after testing login.
**What we did:** `actor_id` is empty for `login_failed`; the account that was tried goes in `target_user`.

## 5. A security header that would have broken the preview
**What the AI gave:** `X-Frame-Options: DENY` on every page.
**What was wrong:** The document page shows the file in an `<iframe>` from our own site, which `DENY` blocks.
**What we did:** Changed it to `SAMEORIGIN`, so only our own pages can frame our content (clickjacking is still blocked).

## 6. The real database password went into the wrong file
**What happened:** Following the setup steps, I pasted my real Neon connection strings into `.env.example` instead of a new `.env` file.
**Why it mattered:** `.env.example` is committed to GitHub, so the database password would have become public.
**How it was found:** `npm run db:migrate` said "Set DATABASE_URL first", and checking the files showed `.env` didn't exist.
**What we did:** Moved the strings into `.env` (git-ignored) and restored placeholders in `.env.example` before the first push. Confirmed with `git ls-files` that `.env` is not in the repo.

## 7. Neon's connection string options
**What was wrong:** Neon's copied string ends with `&channel_binding=require`, which can break the `pg` library, and `sslmode=require` made `pg` print a security warning on every run.
**What we did:** Removed `channel_binding` and switched to `sslmode=verify-full`, which is the strict certificate check `pg` was already doing, now stated explicitly.

## 8. Push failed: the AI assumed the repo name
**What the AI gave:** `git remote add origin https://github.com/Madhavi242/trustvault.git`
**What was wrong:** My repository is named **trustvallet**. GitHub answered "Repository not found".
**What we did:** `git remote set-url origin https://github.com/Madhavi242/trustvallet.git`, then pushed.

## 9. Commits under the wrong name
**What happened:** The first commits were recorded under another GitHub account, because the laptop's global Git settings belonged to someone else, and Windows had that account's GitHub login saved.
**What we did:** Set `git config user.name/user.email` to my own account, re-authored my commits before the first push, removed the old saved login in Windows Credential Manager, and signed in to GitHub as myself.

## 10. First Vercel deploy failed
**What was wrong:** The build stopped at "Set DATABASE_URL (and optionally DIRECT_URL) first." The environment variables were not set in Vercel, and the AI's steps didn't stress that a deploy only sees variables that exist when it starts.
**What we did:** Added `DATABASE_URL` and `DIRECT_URL` in Vercel → Settings → Environment Variables, then **redeployed**. The build log showed "Database is up to date" and the deploy succeeded.

## 11. Users couldn't see attacks on their own account
**What was wrong:** The audit page showed a user only their own actions and their documents. A failed login on *their* account (actor unknown) was hidden from them.
**What we did:** The audit query also includes rows where `target_user` is the current user (`lib/audit-read.ts`).

## 12. The dev toolbar covered the Log out link
**What was wrong:** Next.js's development indicator sat at the bottom-left, over the sidebar's "Log out" link.
**What we did:** Moved it with `devIndicators: { position: "bottom-right" }` in `next.config.ts` (development only).

## What I check now when the AI writes code
- Is the permission check on the **server**, or only hidden in the UI?
- Does a refusal return the **same 404** as "not found", so nobody learns which ids exist?
- Is the audit row written **in the same transaction** as the action?
- Does the AI's advice match the **installed** version of the library?
