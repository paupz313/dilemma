# useless dilemmas

One pointless A-or-B dilemma a day. People vote without an account, see the results, then read and write the arguments for each side.

## Stack

- Astro 7 with on-demand rendering, deployed through `@astrojs/cloudflare` to the Cloudflare Worker `dilemma` (dilemma.pauplat.workers.dev). Workers Builds deploys `main` with `npx cf deploy` and every other branch as a preview with `npx cf previews deploy`.
- Cloudflare config lives in `cloudflare.config.ts` and is run with the `cf` CLI (`cf dev`, `cf build`, `cf deploy`). Do not add a Wrangler config file.
- Cloudflare D1 (SQLite) for data, in the database `useless-dilemmas` bound as `env.DB`, stored in the EU jurisdiction. Every schema change is a numbered SQL file in `migrations/`, applied with `npx cf d1 migrations apply <database id>` (add `--local` for the local copy).
- Better Auth for accounts, running inside the Worker (`src/lib/auth.ts`) and storing its tables in D1: anonymous guests who can upgrade, and sign-in by email with a 6-digit code and a link to it in the same email. There is no Google sign-in.
- Cloudflare Email Sending sends the sign-in emails through the `EMAIL` binding, from the address in `EMAIL_FROM` in `cloudflare.config.ts`. The address must be on a domain onboarded to Email Sending, which needs the Workers Paid plan.
- One font family, Figtree, loaded from `@fontsource-variable/figtree`.

## Safety rules

- Only the Worker reads and writes the database. The browser never gets database access.
- D1 has no row-level security, so every query that touches user data checks the signed-in user in the Worker, and every write goes through one function per action that does that check.
- Queries use bound parameters (`prepare(...).bind(...)`), never string concatenation.
- Guests can vote. Commenting, proposing and flagging need an account.
- A guest's first vote creates a Better Auth anonymous user (`ensureUser` in `src/lib/session.ts`, only after Turnstile), and `votes.voter_id` holds that user's ID. When the guest signs in, `moveVotes` moves their votes to the account; if both voted on the same dilemma, the account's vote stays. Votes left under the old phase 2 `guest` cookie move on the next visit; remove that code at launch.
- The browser can only call the Better Auth routes listed in `PUBLIC_AUTH_ROUTES`. Everything else, such as renaming or creating anonymous users, goes through the Worker's own functions.
- Every vote and every request for a sign-in code is checked with Turnstile (actions `vote` and `sign-in`). Comments and reports are not: they need an account and are rate-limited per account. The site key is in `cloudflare.config.ts`; the secret is the `TURNSTILE_SECRET` Worker secret, also set in the previews base configuration.
- `BETTER_AUTH_SECRET` is a Worker secret. A preview takes its secrets from the previews base configuration on its first deployment only.
- A comment hides for everyone but its author once three accounts report it. Until the phase 5 admin queue, list hidden comments with `SELECT * FROM comments WHERE hidden_at IS NOT NULL`, and restore one with `UPDATE comments SET hidden_at = NULL WHERE id = ?` followed by `DELETE FROM reports WHERE comment_id = ?`.
- Secret keys stay in Cloudflare secrets (and `.dev.vars` locally, which is ignored by git), never in the repository.

## Design

The dilemma page follows the swipe design: a question card in a stack, two options named on the card and on two buttons, a real drag gesture, and a sheet below the first screen that holds the arguments. Results and arguments stay hidden until the person votes. The sheet shows one side at a time and opens on the side the person picked.

## Dilemmas

The dilemmas waiting to be scheduled live in `src/data/dilemmas.json`, each with a question and its two options `a` and `b`. `node scripts/schedule-dilemmas.mjs YYYY-MM-DD` writes the next migration that schedules them one per day from that date; dilemmas already in D1 are skipped. A day runs from midnight to midnight in Paris time, and the home page shows the latest dilemma whose day has come.

## Build plan

1. Setup: repository, Cloudflare Worker and D1 database, a blank page live.
2. Vote: tables, today's dilemma, guest voting, results, Turnstile.
3. Accounts and comments: email sign-in, comments, delete your own, report, profile page.
4. Discovery: past dilemmas ranked by recent activity, trend line, random button, share previews.
5. Community proposals: submission page, votes, flags, filter, admin queue.
6. Launch: domain, privacy page, legal notice, security review, 60 dilemmas scheduled.

Take one phase per session. Write a plan before code, and merge only after testing the preview.

## Commands

- `npm run dev`: local server. Copy `.dev.vars.example` to `.dev.vars` first; it holds Turnstile's test secret and a local `BETTER_AUTH_SECRET`. Local dev prints sign-in emails to the log instead of sending them: read the code with `npx astro dev logs`.
- `npm run build`: production build into `.cloudflare/output`.
- `npm run check`: Astro type check.
- `npx cf deploy --dry-run`: validate a deploy without uploading.
- `npx cf d1 migrations apply 6fc06848-7760-45e2-aa92-ffbfe1d1ce59 --local`: set up the local database.
- `/api/health`: returns `{"ok":true,"db":true}` when the Worker can reach D1.
