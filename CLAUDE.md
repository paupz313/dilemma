# useless dilemmas

One pointless A-or-B dilemma a day. People vote without an account, see the results, then read and write the arguments for each side.

## Stack

- Astro 7 with on-demand rendering, deployed to Cloudflare Workers through `@astrojs/cloudflare`.
- Cloudflare config lives in `cloudflare.config.ts` and is run with the `cf` CLI (`cf dev`, `cf build`, `cf deploy`). Do not add a Wrangler config file.
- Supabase Postgres for data and Supabase Auth for accounts (anonymous sign-in for guests, Google and email magic link). Every schema change is a migration in `supabase/migrations/`.
- One font family, Figtree, loaded from `@fontsource-variable/figtree`.

## Safety rules

- The browser never writes to the database. The Worker checks the user, then writes.
- The Worker talks to Supabase with the user's own token so row-level security applies. The secret key is only for admin actions.
- Row-level security is on for every table.
- Guests can vote. Commenting, proposing and flagging need an account.
- Secret keys stay in Cloudflare secrets (and `.dev.vars` locally, which is ignored by git), never in the repository.

## Design

The dilemma page follows the swipe design: a question card in a stack, two options named on the card and on two buttons, a real drag gesture, and a sheet below the first screen that holds the arguments. Results stay hidden until the person votes.

## Build plan

1. Setup: repository, Supabase and Cloudflare projects, a blank page live.
2. Vote: tables, today's dilemma, guest voting, results, Turnstile.
3. Accounts and comments: Google and magic link, comments, delete your own, report, profile page.
4. Discovery: past dilemmas ranked by recent activity, trend line, random button, share previews.
5. Community proposals: submission page, votes, flags, filter, admin queue.
6. Launch: domain, privacy page, legal notice, security review, 60 dilemmas scheduled.

Take one phase per session. Write a plan before code, and merge only after testing the preview.

## Commands

- `npm run dev`: local server.
- `npm run build`: production build into `.cloudflare/output`.
- `npm run check`: Astro type check.
- `npx cf deploy --dry-run`: validate a deploy without uploading.
