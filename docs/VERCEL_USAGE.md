# Vercel usage: how to keep this project inside the free tier

Team `rayan611` is on the **Hobby** plan. Several limits are shared by *all* projects in the team (sweden360, concordia, lingo3, rayan611-website, sites-control-center, ajilonline). When one is used up, Vercel **pauses every project** until the month resets. There is no spend cap or alert you can configure on Hobby, so prevention is the only tool.

The meter that ran out first (Dec 2026) is **Fluid Active CPU (4 h per month)**: the time function code actually runs. Time spent waiting for the database or an AI model is *not* counted; rendering pages, parsing big JSON, building XML, image work, crypto and redirects *are*.

## Where to look (read-only, every time before and after a change)
- Dashboard: Vercel → team `rayan611` → **Usage** (https://vercel.com/teams/rayan611/usage). Open *Fluid Active CPU*, then use the tabs **Projects**, **Regions**, **Runtime**, **Type**. Hobby shows a chart per metric; click the caret to expand.
- CLI: `vercel billing usage --since 30d --group-by project` (use `--group-by region` for regions).
- Logs: Hobby keeps only **1 hour** of runtime logs (`vercel logs --project <name>`), so look right after a spike.
- Other meters to glance at: Function Invocations, Fast Origin Transfer, CDN Requests, Image Transformations, ISR reads/writes, Build Minutes, Deployment Storage, Web Analytics events.

## Rules for anyone (human or AI) changing this repo
1. **Cache everything public.** A public page or API response must be static, ISR (`revalidate`), or carry `Cache-Control: public, s-maxage=<seconds>, stale-while-revalidate=<seconds>`. Use `force-dynamic`, `cookies()`, `headers()` or `no-store` only where the response is really per-user. One `cookies()` call in a shared layout makes every page uncacheable.
2. **Sitemaps and `robots` are crawled all day.** They must be cached (at least 1 h) and must not run queries per request.
3. **Keep middleware/proxy tiny.** It runs on every request. No big JSON imports, no database calls.
4. **Crons are rare and short.** Add one only if needed; prefer the lowest frequency that works; never retry slots "just in case".
5. **Beacons and polling:** no per-page-view function calls if avoidable; batch, or skip bots *before* starting a function.
6. **Keep functions in the region of their database** (this team: `fra1`, next to Neon eu-central-1).
7. **Images:** use pre-sized files or `unoptimized` for static art; every distinct size/format is a billable transformation.
8. **Builds:** previews for `claude/*` and `dependabot/*` branches are switched off (Ignored Build Step). Do not turn them on. Docs-only commits should use `[skip vercel]` in the message. Pushing many commits to `main` in a row = many production builds: batch them.
9. **Never add** analytics/Speed Insights/Observability add-ons, AI Gateway, Blob or Edge Config without asking the owner: they have their own meters.
10. Measure, don't guess: after any performance change, compare the daily Fluid Active CPU minutes of this project over the next 24 h and write the result in the project's handoff/changelog.

## Safe emergency levers (ask the owner first, all reversible)
- Vercel → Firewall: turn on **Bot Protection** / challenge mode for obvious crawlers (not Googlebot/Bingbot).
- Raise `s-maxage` on the busiest public routes.
- Disable a cron or lower its frequency in `vercel.json`.
- As a last resort pause the project from Project Settings (nothing runs, nothing is billed). Upgrading to Pro (about $20/month) is the fallback; it also unlocks usage alerts and Spend Management.

## Weekly checklist (5 minutes)
- [ ] Usage → Fluid Active CPU: any project above ~30 min/day?
- [ ] Usage → Function Invocations and CDN cached-vs-uncached ratio (Ratio view): is most traffic uncached?
- [ ] Old preview deployments deleted (Deployments tab → filter Preview)?
- [ ] Any new `force-dynamic`, cron, or middleware matcher since last week?

## Project-specific: lingo3 (Vite app plus serverless functions in `/api`)
**Known facts:** `vercel.json` rewrites `/`, `/academy`, `/academy/*` and `/sitemap.xml` to **`api/academy-page`**, so every visit to the public landing and academy pages runs a function. Its responses carried only `s-maxage=60`; now `public, s-maxage=900, stale-while-revalidate=3600` (done Dec 2026). `git.deploymentEnabled.main` is `false` (pushes to `main` do not deploy: confirm that is intended).
- **Biggest lever:** raise the cache on `api/academy-page` (HTML and sitemap) from 60 s to something like `public, s-maxage=3600, stale-while-revalidate=86400`. The page then runs once an hour per URL instead of once per minute per URL. Keep `no-store` for the `noindex`/private variants.
- Other functions (`ai-status`, `translate`, `tts`, `story`, `expand`, `grammar-examples`, `ord`, `academy-notify`, `locale`) are user actions: keep them lean, validate input first, return early on bad requests and bots.
- `tts` and `translate` do the most work per call: cache their results (same text and language gives same answer) in the database or with `s-maxage` for GET.
- Previous problem: about 100 deployments in a month, 11 failed (one old branch). Keep CI green locally before pushing; a failed build still uses minutes.
- Project `git` settings: keep `claude/*` and `dependabot/*` previews off.
