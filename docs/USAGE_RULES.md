# Usage rules: minimum CPU, minimum database work, minimum AI

Standing rules for every change to this project, by a person or by an AI assistant.
Read them before you change code, config, crons, queries or deploy settings.

**Why they exist.** All of the owner's sites share one Vercel team allowance. In December 2026 the allowance ran out and every project was paused at once.
The bill of 20–22 December 2026 showed where the shared allowance went: observability events, ISR writes, build minutes and function CPU. One project made two thirds of the list value, mostly through many deployments.
A cheap site is a fast site: the same habits that save CPU save visitors' time.

## The rules

1. **Serve from the cache.** A public page is static, or answers with `Cache-Control: public, s-maxage=…` (at least 1 hour; `sitemap.xml` and `robots.txt` too). A visit must not wake a function.
   Check: a second request to the page shows `x-vercel-cache: HIT`. The Control Center checks this every week.
2. **No work per visit that can be done once.**
   - No server call for every page view. Count visits from the browser straight to the database with one small function (cookieless), as the visit counters do.
   - No polling faster than every 60 seconds. No refresh timers on public pages.
   - A cron runs only as often as its data changes. Say in a comment why its interval is needed.
   - Refuse crawlers and script clients before they touch the database or a function (check the user agent first).
3. **Database: read less, write less.**
   - Select only the columns you use. Never `select *` on a table that can grow.
   - Every list has a `limit` and pages. Every column used in `where` or `order by` has an index.
   - No query inside a loop (N+1): fetch in one query or one function.
   - Count and sum in the database. Keep daily counters instead of one row per event, and delete or fold old temporary rows (a retention rule for every log-like table).
   - Use the pooled connection string from serverless code. Let the database sleep when idle: no keep-alive pings.
4. **AI only when code cannot do it.**
   - Use plain code, a lookup or a cached answer first. Cache AI answers by a hash of the input.
   - Smallest model that does the job, a hard cap on output length, and a cap on calls per run.
   - Never call AI inside a loop, a cron or a page render without a cap. Never twice for the same input.
5. **Builds and deploys are not free.**
   - Branches `claude/*` and `ccr-*` are not built by Vercel; docs-only, tests-only and markdown-only commits are not built either (`scripts/vercel-ignore.sh`, set as `ignoreCommand` in `vercel.json`).
   - Put `[deploy]` in a commit message to force a build.
   - Batch changes: about 15 production deployments per project per week is the ceiling the Control Center warns at.
   - No paid add-on (Web Analytics, Speed Insights, Observability Plus, Blob, Edge Config, AI Gateway) without the owner saying yes.
   - ISR: revalidate by time, 1 hour or more. Never revalidate on every request or in a loop (ISR writes are billed).
6. **Send less data.** Paginate, send only the fields the screen shows, size and compress images, fetch once per page and reuse the result. Realtime subscriptions only where the screen is truly live.
7. **Measure before and after.** A change that adds a cron, a function, a query or an AI call says in its description what it costs per day and how it is capped.

## Before you merge: five questions

1. Does a visit to a public page now run server code or a query that it did not before? If yes, can it be cached?
2. Does any new query lack a `limit`, an index or a retention rule?
3. Does anything call AI, and is it cached and capped?
4. Does the change add a cron, a poll or a timer? Is its interval the slowest that still works?
5. Will this commit build when it only changes docs? (It must not.)

## How these rules are checked

- **Control Center, weekly and monthly code check** (`docs/WEEKLY_CHECK.md` in the Control Center repo): home page cache hit (`home-not-cached`), and, with `VERCEL_TOKEN` set, builds per project: too many production deployments (`many-deploys`), branch previews that really built (`branch-previews-built`) and failing builds (`failing-builds`).
- **This repo's CI** runs its own checks; this file is the standard they follow. The Control Center repo holds the checks (`lib/weekly-checks.js`).
- Findings arrive in the weekly mail with a priority score. Paste the mail into a chat with Claude and say "fix these".

## See also

`docs/VERCEL_USAGE.md` lists where to read the meters (dashboard, CLI, logs). Its plan and limit numbers can be out of date: the team was on Hobby until 20 December 2026 and is billed on Pro since then; the habits are the same.

## This repo

Lingo3 `main` does not deploy by itself (`vercel.json` `git.deploymentEnabled.main` is false), so a merge costs no build. Deploy on purpose, after batching. Public Academy pages are served through one rewrite to `api/academy-page`: keep its responses cacheable (rule 1), and keep visit counting browser-to-database (`src/lib/visits.ts`).
