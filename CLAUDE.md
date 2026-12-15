# useless dilemmas

One pointless A-or-B dilemma a day. People vote without an account, see the results, then read and write the arguments for each side.

## Stack

- Astro 7 with on-demand rendering, deployed through `@astrojs/cloudflare` to the Cloudflare Worker `dilemma` (dilemma.pauplat.workers.dev). Workers Builds deploys `main` with `npx cf deploy` and every other branch as a preview with `npx cf previews deploy`.
- Cloudflare config lives in `cloudflare.config.ts` and is run with the `cf` CLI (`cf dev`, `cf build`, `cf deploy`). Do not add a Wrangler config file.
- Cloudflare D1 (SQLite) for data, in the database `useless-dilemmas` bound as `env.DB`, stored in the EU jurisdiction. Every schema change is a numbered SQL file in `migrations/`, applied with `npx cf d1 migrations apply <database id>` (add `--local` for the local copy).
- Better Auth for accounts, running inside the Worker and storing its tables in D1: anonymous guests who can upgrade, Google sign-in, email magic link.
- One font family, Figtree, loaded from `@fontsource-variable/figtree`.

## Safety rules

- Only the Worker reads and writes the database. The browser never gets database access.
- D1 has no row-level security, so every query that touches user data checks the signed-in user in the Worker, and every write goes through one function per action that does that check.
- Queries use bound parameters (`prepare(...).bind(...)`), never string concatenation.
- Guests can vote. Commenting, proposing and flagging need an account.
- A guest is recognised by a random ID in the `guest` cookie, set on their first vote. Phase 3 moves these votes to Better Auth's anonymous user.
- Every vote is checked with Turnstile in the Worker (`src/lib/turnstile.ts`). The site key is in `cloudflare.config.ts`; the secret is the `TURNSTILE_SECRET` Worker secret, also set in the previews base configuration.
- Secret keys stay in Cloudflare secrets (and `.dev.vars` locally, which is ignored by git), never in the repository.

## Design

The dilemma page follows the swipe design: a question card in a stack, two options named on the card and on two buttons, a real drag gesture, and a sheet below the first screen that holds the arguments. Results stay hidden until the person votes.

## Dilemmas

The dilemmas waiting to be scheduled live in `src/data/dilemmas.json`, each with a question and its two options `a` and `b`. `node scripts/schedule-dilemmas.mjs YYYY-MM-DD` writes the next migration that schedules them one per day from that date; dilemmas already in D1 are skipped. A day runs from midnight to midnight in Paris time, and the home page shows the latest dilemma whose day has come.

## Build plan

1. Setup: repository, Cloudflare Worker and D1 database, a blank page live.
2. Vote: tables, today's dilemma, guest voting, results, Turnstile.
3. Accounts and comments: Google and magic link, comments, delete your own, report, profile page.
4. Discovery: past dilemmas ranked by recent activity, trend line, random button, share previews.
5. Community proposals: submission page, votes, flags, filter, admin queue.
6. Launch: domain, privacy page, legal notice, security review, 60 dilemmas scheduled.

Take one phase per session. Write a plan before code, and merge only after testing the preview.

## Commands

- `npm run dev`: local server. Copy `.dev.vars.example` to `.dev.vars` first; it holds Turnstile's test secret.
- `npm run build`: production build into `.cloudflare/output`.
- `npm run check`: Astro type check.
- `npx cf deploy --dry-run`: validate a deploy without uploading.
- `npx cf d1 migrations apply 6fc06848-7760-45e2-aa92-ffbfe1d1ce59 --local`: set up the local database.
- `/api/health`: returns `{"ok":true,"db":true}` when the Worker can reach D1.
