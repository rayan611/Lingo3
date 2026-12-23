2026-12-22 · v0.8.11 (first visit, set-up and Today, PR #85, main 13d452d) is live as dpl_hWgAxcZq9MnFW9w9AYaNSezf7cTu; lingo3.com/version.json reports 0.8.11. Rollback target dpl_HHTqsJV9QRrGAJoLbCi9bSge9PtG (v0.8.10); the extra database function is harmless to leave. `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md` reviewed, unchanged.

## 2026-12-22 — First visit, set-up and Today (v0.8.11)

See CHANGELOG. Merged and deployed 2026-12-22. Migration `20261222120000_user_funnel.sql` applied 2026-12-22. **Release:** owner approved on 2026-12-22; goes out after #82, #83, #84 and #86, which are live. Rollback target dpl_HHTqsJV9QRrGAJoLbCi9bSge9PtG (the extra function is harmless to leave). **Not verified:** a real account, a real phone, the live database. **Next package:** daily reminders (push and weekly e-mail).

**Routes:** updated `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md` (`/` is Today when signed in, new `/add`).

2026-12-22 · production releases today: v0.8.7 (PR #84, main de4ae16) as dpl_CdRzfuJ3tAYQ7CL7zhT34mtTWt8r; v0.8.9 (PR #86, main b46ac64) as dpl_DVo2SJmTcZu5DRoFoxmkdsWA4YyY, /version.json reports 0.8.9. The entries below that call these "unreleased" were written before the release. v0.8.8 (admin panel, PR #82) and v0.8.10 (visitor numbers, PR #83) are live together (main 731c1de) as dpl_HHTqsJV9QRrGAJoLbCi9bSge9PtG; rollback target dpl_DVo2SJmTcZu5DRoFoxmkdsWA4YyY (the extra tables are harmless to leave). Database: migration account_deletion_unblocked is recorded in production as version 20261222105718.

2026-12-22 · uptime check covers lingo3.com and concordia360.com only; glowis.app is retired (owner). No app, route or database change; `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md` reviewed, unchanged.

## 2026-12-22 — Visitor numbers (v0.8.10)

See CHANGELOG and D-15. Branch `claude/project-thread-bfzmn6`. **Database:** `20261222100000_site_visits.sql` applied 2026-12-22 (tables closed to clients, admin function closed to guests, no new unexpected advisor warning). **Release:** goes out with the admin panel (v0.8.8, PR #82) in one production deployment. **After deploy:** open lingo3.com signed out, check that `site_visit_days` gets a row (this proves the live request headers carry an IP address), then check Admin Studio. The panel sits below the Admin Studio overview.

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`; no new URL.

## 2026-12-18 — Admin Studio rebuilt (v0.8.8)

See CHANGELOG. Branch `claude/project-thread-eicqqv`, PR pending. **Implemented and tested** (`npm test` switch off and on, typecheck, build); **not merged, not deployed**. **Database:** migration `20261218120000_academy_admin_controls.sql` was applied on 2026-12-22 (owner ran it in the Supabase SQL Editor after the connector's confirmation prompt timed out twice; it is therefore not listed in Supabase's migration history). Verified by query: settings row, 4 seeded sections, every post has a section, `ai_tier` columns + `guard_ai_tier` trigger, all new functions, `analysis` kind. **Premium AI needs** `ANTHROPIC_API_KEY` on Vercel (already used as the last fallback); without it premium learners simply get the free chain. **Next action:** release together with PR #83 (visitor statistics, its migration first), review the preview, then the owner's go-ahead for the manual production deploy (D-01). The old `academy_admin_users` body is in migration `20261118172726` plus the live phone/username/last_sign_in_at fields (restore from git history if the undo is ever run).

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`: no new URL; sections can now be switched off by an admin.

## 2026-12-22 — Site audit fixes (v0.8.9)

See CHANGELOG. Branch `claude/project-thread-ezstko`; not merged or deployed. **Tested:** `npm test`, typecheck, build, the built site in Chromium (App and Academy, phone and desktop, mock data), the migration up/down/up on a local PostgreSQL 16 with the same foreign keys (not the full schema or its triggers). **Not verified:** a real account deletion, a live Claude call, a phone. Migration `20261222110000` applied to production 2026-12-22 (foreign keys read back and correct). **Next action:** deploy after PR #84. **Still open from the audit:** `zod` 3 to 4 (high advisory, breaking upgrade), backup secrets were never set so no backup exists, leaked-password protection is off, App screens are English only.

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`; no route change.

## 2026-12-22 — SEO and blank front page (v0.8.7)

See CHANGELOG. Branch `claude/project-thread-gn9u53`; not merged or deployed. No database change, no new environment variable. **Next action:** owner review; after deploy check that `/settings` answers `X-Robots-Tag: noindex, follow`, that `/` and `/academy` do not, and submit `/sitemap.xml` in Google Search Console. **Risk:** PR #82 also touches `Academy.tsx` and the documentation files; merge one, then update the other.

**Routes:** updated `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md` (`/?lang=`).

2026-12-18 · v0.8.5 production: PR #80 squash-merged to main as cef564c0a39f0e4f192b8c124051d41a9f655c10; production deployment dpl_DAUdxK88xeRWq46KaZaMpB97xRVN READY with lingo3.com and www aliases, no alias error; /version.json on the deployment reports 0.8.5. No database change. Not checked from the build session: lingo3.com directly (blocked there), a signed-in account. Rollback target: v0.8.4 dpl_9x9HJiM3BXvtHfKejnazj5NnuJV2 (commit 6d9ba5c8).

## 2026-12-18 — Practice report in My Academy (v0.8.5)

See CHANGELOG. Branch `claude/project-thread-ndavg7`, PR pending. **Tested:** `npm test` (switch off and on), typecheck, build. **Not verified:** a phone, a real account with practice data. **Note:** while D-12 is on, teachers reach no classroom tool from the menu; Admin Studio is unchanged.

2026-12-18 · v0.8.4 production (includes v0.8.2 and v0.8.3): PR #79 squash-merged to main as 6d9ba5c84127b1fe2a54792ed48f9f479ed7b46b; production deployment dpl_9x9HJiM3BXvtHfKejnazj5NnuJV2 READY with lingo3.com and www aliases, no alias error; /version.json on the deployment reports 0.8.4 and /api/practice answers (405 to GET). Migrations 20261218100000 and 20261218110000 (public.practice_items) applied before deploy. Not checked from the build session: lingo3.com directly (blocked there), a signed-in practice run with live model keys. Rollback target: v0.8.1 dpl_6GmrJFpJCqM3spwms7KVL9bp67kN (commit 651c4b89); the extra table is harmless to leave.

## 2026-12-18 — Practice modes (v0.8.4)

See CHANGELOG. Same branch and PR #79. Migration `20261218110000` (kind `note`) applied. **Tested:** `npm test` with the switch off and on, typecheck, build. **Not verified:** live model output for lessons, follow-ups and the level check; a phone. **Not built:** role-play (owner declined for now).

## 2026-12-18 — Academy daily practice (v0.8.3)

See CHANGELOG. **Implemented on branch `claude/project-thread-ndavg7` (PR #79, together with v0.8.2); not merged or deployed.** Migration `20261218100000` (`public.practice_items`) is applied to the Lingo3 database; the shipped app ignores it. **Tested:** `npm test` (incl. `scripts/check-practice.ts`) with the catalogue switch off and on, typecheck, build. **Not verified:** real model calls through `/api/practice`, a phone, signed-in screens with real data. **Next action:** owner review; on deploy no new environment variable is needed (uses the existing model keys).

## 2026-12-18 — Courses and teachers hidden (v0.8.2)

See CHANGELOG. **Implemented and tested on branch `claude/project-thread-ndavg7`; not merged or deployed.** One switch `src/academy/visibility.ts` (D-12). **Tested:** `npm test` with the switch off and on (navigation, behaviour and SEO checks follow the switch), typecheck, build. **Not verified:** a real phone, signed-in screens with real data. **Signed-in home** still shows the class summary (Today card, upcoming classes, homework) for students who have classes; it is empty for others and is the place where the planned daily practice will go. **Next action:** owner review of the PR; then the daily-practice plan (word list, practice journal, daily test) once approved.

**Routes:** updated `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md` (catalogue routes now open Academy home).

## 2026-12-02 — Ordberättelser (v0.8.1)

See CHANGELOG. **Implemented, merged (PR #76, 651c4b89) and deployed to production as dpl_C6sgJijW1PpfzSCHGkibBU9zAksa (READY, 2026-12-02); live version file and real model output not yet checked.** **Database:** migration `20261201120000_ordberattelser.sql` applied to the Lingo3 project (table `ord_items`, RLS owner-only; existing `stamp_synced_at` reused). **Tested:** `npm test` (includes new `check-ord.ts`: scheduling, queue, glossary merge per language, endpoint validation, sync reconcile on fake IndexedDB), typecheck, build. **Not verified:** real model answers (needs a signed-in session and provider keys), real phone/RTL layout of the word card for Persian, a second device syncing. **Risks:** preview builds share the production Supabase project; merging `main` is a release. **Next action:** open a preview, sign in, press "Ny text", tap words with e.g. Persian + Italian selected, review a card, then check a second device receives the deck.

**Routes:** updated `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md` (new `/ordberattelser`).

## 2026-11-26 — Reading Library (v0.8.0)

See CHANGELOG. **Implemented, tested locally, not deployed.** `src/reading/library.ts` (pure logic), `src/ui/ReadingLibrary.tsx`, tab `library` at `/library`, data in `public/reading/`. **Next:** more stories per level (run `python3 scripts/reading-coverage.py --unused <LEVEL> 70` and write toward the words no story uses), German stories for A1/A2, then word search over `vocab.json`. **Risk:** ticks live in localStorage only; the JSON is not precached by the service worker.

**Routes:** updated `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md` (new `/library`).

## 2026-11-26 — Scheduling v2 (v0.7.29)

See CHANGELOG. **Known limits:** when a student suggests several times, no availability slot is reserved, so two students can suggest the same slot; the teacher's confirmation is guarded by the existing overlap check on confirmed lessons. Fixed lessons ignore the teacher's published availability slots and time-off (they check only overlap with confirmed lessons); the weekly slot builder and fixed lessons are separate tools. **Next:** show teacher time-off in the week view; optional reminder e-mail; real-account test.

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`; no new URL.

## 2026-11-25 — Phases 3–4 subset (v0.7.28)

See CHANGELOG. **Database:** migrations 20261125180000 (indexes) and 20261125190000 (reviews read side) applied; checked: anon cannot read reviewer ids, reviews_on = false. **Not verified:** a real review being written and shown (needs the switch on plus a completed lesson), progress numbers with real data. **Next:** owner decides payment market (blocks packages/payments/guarantee); AI draft endpoint; richer teacher profile; design v2 part 3.

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`; no new URL (level check lives inside `/academy/path`).

## 2026-11-25 — Audit and standards (v0.7.27)

**Implemented:** see CHANGELOG. **Tested:** `npm test` (includes `check:ui`), typecheck, build, mock-data headless audit (`docs/AUDIT_2026-11-25.md` §Method). **Database:** migration 20261125180000 applied (indexes only). **Not verified:** anything with real accounts, real phones, e-mail delivery, the original refresh error. **Next action:** design v2 part 3 (Today screens, admin tabs) on `docs/UI_STANDARDS.md`; lower the CSS ceilings as debt is removed; owner: leaked-password protection and the two Vercel variables.

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`; no route change.

## 2026-11-25 — Design v2 part 2 (v0.7.26)

See CHANGELOG. Verified: tests, build, mock screenshots. **Not verified:** real signed-in booking end to end, step 3 screen, Persian/RTL layout of the sheet, desktop booking layout. **Next:** check those on a real device; then per-role Today layouts and the remaining pages.

## 2026-11-25 — Design v2 part 1 (v0.7.25)

See CHANGELOG. **Next:** course cards, teacher profile, booking as a 3-step bottom sheet, then the signed-in Today screens on the same tokens. Deploy by manual production build (main does not auto-deploy).

## 2026-11-25 — Refresh loading indicator (v0.7.24)

See CHANGELOG. Preview of v0.7.23 verified over HTTP (200, version.json). **Next:** verify v0.7.24 preview, then promote; ask the user for the exact error text if refresh still fails.

## 2026-11-25 — Phone menu and refresh fixes (v0.7.23)

**Found:** production was still v0.7.19 (dpl_EWc8J2…); pushes to `main` only create preview deployments. **Fixed:** see CHANGELOG. **Tested:** `npm test`, build, local phone reproduction (menu top −416 px before, 364–768 px after; 3 reloads mounted). **Not verified:** the user's real refresh error (no message captured; cause inferred from the server fallback code and not reproduced live).

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`; no route change.

## 2026-11-25 — Phase 2 navigation and overview (v0.7.22)

**Implemented:** see CHANGELOG. **Tested:** `npm test`, build, mocked navigation check (updated for the guest bar), local phone screenshot. **Not verified:** signed-in role views and real devices. **Next:** guided enrolment flow, signed-in menus per role, then Phase 3 (profile, filters, progress, reviews).

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`; no route change.

## 2026-11-25 — Phase 1 class → word bank (v0.7.21)

**Implemented:** see CHANGELOG. **Database:** migration 20261125120000 applied to Lingo3 project; RLS on, student/teacher read only, writes only via `academy_publish_lesson`; verified anon cannot execute it. **Tested:** `npm test`, build; delivery logic with fake IndexedDB. **Not verified:** real teacher publishing and student receiving; email (needs Vercel env `RESEND_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`; sender `academy@lingo3.com`, domain verified in Resend). **Next:** Phase 2.

**Routes:** `/api/academy-notify` added (POST, not a navigation entry); no page route change.

## 2026-11-25 — Academy foundation, Phase 0 (v0.7.20)

**Implemented:** see CHANGELOG. **Tested:** full `npm test`, typecheck, production build. **Deployed:** pushed to `main` by owner's instruction (no test site). **Not verified:** real signed-in student/teacher/admin flows, lazy-chunk loading on a real device. **Next:** Phase 1 (lesson words into the App) then Phase 2 (navigation and enrolment); plan in `docs/ACADEMY_IMPROVEMENT_PLAN.md`.

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`; no route change.

## 2026-11-25 — Academy review and phased plan (documentation revision; app v0.7.19)

**Done:** review of App and Academy (code, RLS, build, local screenshots; live site and Supabase not reachable, signed-in roles not exercised) and evaluation of the owner's PDF. Plan written to `docs/ACADEMY_IMPROVEMENT_PLAN.md`. No runtime change.

**Next action:** owner chooses payment market; start Phase 0 (restructure Academy code, no behaviour change) on a feature branch, behind `academy_features` switches for later phases.

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`; no route change.

## 2026-11-22 — Academy session closeout (documentation revision; app v0.7.19)

**Current production:** v0.7.19, runtime commit `49c48096cf756c9128e518c885b05ff43b739878`, PR #72, Vercel deployment `dpl_EWc8J2MAS4swJW2D9zeAZn5dFTRe`, promoted to production after rollback. `lingo3.com/version.json` returned 0.7.19; `/academy.html?lang=fa` led to the Persian Academy HTML over HTTP. These observations do not prove the user's device rendered or redirected successfully. Earlier dated pending/rollback entries below are historical and superseded by this entry.

**Implemented and released:** PR #70 / v0.7.17: reference-inspired Academy home, published course and teacher previews, language and App shortcuts, responsive bottom navigation, keyboard focus and existing-role admin settings entry. PR #71 / v0.7.18: signed-in student home shows courses, upcoming individual bookings, assigned homework and teacher-recorded progress; My Courses links to the catalogue; mobile links for home, courses, My Academy, read-only profile and settings; desktop menu links to courses/profile. Existing teacher/admin flows and authorization code were retained. PR #72 / v0.7.19: server-side temporary redirect `/academy.html` → `/academy` and boot mount marker to detect failures with server-rendered root markup. No Academy data or database schema changed in these three PRs.

**Why redirect was added:** user screenshot exactly matches the old `public/academy.html` fallback link. Screenshot did not show its URL and the actual cause of the user's failure to redirect was not independently established. User has not confirmed the new version works on their device. Existing cached old HTML or other causes remain possible. Do not claim root cause or device-level resolution without evidence.

**Verification:** local full test suite and production build passed for v0.7.19; PR #72 CI #363 succeeded; Vercel preview redirect returned Persian Academy HTML with `lang=fa`; production version and redirect HTTP checks passed. Previous v0.7.18 test coverage included mocked React student/teacher/admin behavior and 238 navigation assertions. Authenticated real student/teacher/admin end-to-end, real-device/mobile and desktop viewport checks, browser console and accessibility acceptance remain unverified: executor Chromium could not start due to socket restriction. HTTP 200 or passing mocked tests is not functional acceptance. Production rollback candidate v0.7.17: `dpl_2tTqZSbe5g23SuC63oScTJhWypJr`.

**Open items / next:** (1) Ask user to confirm `/academy` and legacy link on their own device; if still broken capture full URL, visible error and whether signed in, then investigate without clearing local data. (2) Verify real signed-in roles and 320/768/1024/1440px layouts, course enrollment, links, homework, settings and admin access. (3) Home summary includes individual bookings only; group classes remain in Schedule. (4) Profile is read-only; editing was not specified or implemented. (5) Reference Base44 home, dashboard and mobile navigation were inspected, but full section/function comparison and complete visual redesign were not established. Teacher hard deletion remains blocked for the archived teacher with historical booking by FK; retain history unless separately approved. No user data deleted.

**Routes:** reviewed `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md`: `/academy.html` redirects to `/academy`; `/academy/my` has My Courses and profile UI state; no new URL. This is documentation only and does not change runtime.

## 2026-11-22 — Legacy Academy entry (v0.7.19, unreleased)

User screenshot displays exact legacy public/academy.html link. The old page uses only meta refresh to /academy. Add temporary server redirect /academy.html → /academy, retaining old HTML fallback. Screenshot does not show address, so exact entry URL and cause of non-redirect remain unconfirmed; older cached copies could still serve the fallback. Includes prior SSR boot diagnostic fix. No schema or data change. Production currently rolled back to v0.7.17; main contains v0.7.18. Full npm test and production build passed, including config and boot checks. Test redirect on actual preview before restoring latest. No signed-in browser or real-device acceptance yet. SITEMAP/ROUTE_INDEX reviewed.

## 2026-11-22 — Academy blank page investigation (v0.7.19, unreleased)

User reported blank Academy after v0.7.18; Vercel rollback to v0.7.17 succeeded, but user still reports issue. /academy, entry assets and version endpoint return HTTP 200; no matching server error logs, which cannot observe browser errors. Chromium in executor could not start due to socket restrictions; actual client error remains unknown. Found boot fallback detects empty root only, while SSR puts children in root; use explicit React mount marker. Focused SSR/empty-mount test, docs check and TypeScript/Vite production build passed. This improves diagnostics and is not a confirmed root-cause fix; do not release without verification. Production remains v0.7.17 due to rollback; main contains v0.7.18, so next deployment must account for this. SITEMAP and ROUTE_INDEX reviewed with no routing changes. Next: obtain actual browser error and verify fix.

## 2026-11-21 — Student home and navigation (v0.7.18, pending release)

Branch feat/academy-student-dashboard-20261121, based on production b3d1b37. Home uses existing scoped Academy data for enrollments, upcoming individual bookings, assigned homework and teacher-recorded progress; links to existing classroom. Bottom bar adds My Courses, My Academy, read-only account profile and settings; catalogue provides Add course and admin entry remains role guarded. No database, permissions or existing teacher/admin functionality changed. Group classes remain in the existing Schedule and are not included in the home summary; profile editing is not implemented. No real signed-in or viewport browser acceptance available. SITEMAP and ROUTE_INDEX reviewed; no new route. Full npm test passed, then focused 238-assertion mocked navigation and summary behavior tests, docs checks and production build passed after the final desktop menu change. Preview and production verification pending.

## 2026-11-21 — Student home request (v0.7.17, incomplete)

Added homepage App, course, teacher and language shortcuts, plus an admin-only entry to Admin Studio from settings, preserving existing role guard. Full student homepage (enrollments, upcoming classes, homework and progress), My Courses bottom navigation/add flow, profile and settings navigation remain outstanding. User explicitly requested deployment; do not release incomplete scope. Full npm test and production build passed; checks use mocked role transport and do not specifically verify this new admin shortcut. Real role and mobile browser verification pending. Sitemap and route index reviewed. Base44 unavailable to current web access. Next: implement requested dashboard and navigation, verify roles and viewports, then deploy only after checks pass.

## 2026-11-21 — Academy discovery and accessibility (v0.7.17, unreleased)

Continued feat/academy-reference-navigation-20261121. Homepage now previews up to three active courses and teachers using existing data, with loading and empty states and catalogue/detail links. Hero links to courses, teachers and the existing learning path. Added skip link, focus styles, responsive discovery cards, workspace navigation styling and mobile back-to-top spacing. Existing roles, routes and data contracts retained; previews exclude drafts even for admins. No database changes. SITEMAP and ROUTE_INDEX reviewed. Reference previously inspected in browser; reference unavailable to web tool in this session. Full visual and role-based browser acceptance, further reference comparison and release remain open. Full npm test and TypeScript/Vite production build passed; role and navigation tests use mocked transport. Browser acceptance not performed.

## 2026-11-21 — Academy reference-inspired mobile navigation (v0.7.17)

Branch feat/academy-reference-navigation-20261121, based on bd74027. Added mobile Home, Courses, My Academy and complete-menu shortcuts with active state, keyboard-accessible buttons, light/dark colors and safe-area spacing. No data, security or URL changes. SITEMAP and ROUTE_INDEX reviewed. Base44 home, dashboard and mobile navigation inspected; complete reference comparison and comprehensive redesign remain open. Full npm test and production build passed; updated focused navigation test passed 230 assertions across mocked roles, including mobile shortcuts and Escape. Not deployed. Signed-in roles and viewport browser acceptance remain unverified. Next: complete reference inventory and redesign, test real role flows and responsive layouts before release.

2026-11-22 · Lingo3 v0.7.16 production VERIFIED: PR #69 merged as 05676afc05d394593efb4d8510d5c8c8a9df713a. Vercel production dpl_4u9gSmHfQ9aCcqRvGKBkiWnKXjN7 READY; lingo3.com and www.lingo3.com aliases attached, Git SHA matched. GitHub CI #353 typecheck, full regression (including teacher deletion helper), production build SUCCESS. Preview dpl_AxS3LqTThjPLGtmtTxHsMPsCKU5z READY. Live HTTP: /academy/admin 200 noindex, /academy/teachers?lang=fa 200 indexable, /sitemap.xml 200 no private admin URL. Database confirmed 1 archived teacher linked to 1 existing booking; under admin read permissions booking preflight works. New UI reports actual booking count and explains retention before destructive delete; PostgREST object is formatted (no [object Object]). Booking and teacher records untouched; existing FK constraints preserve history. Sitemap/Route Index reviewed unchanged. Authenticated owner browser click test not performed. Rollback: prior production dpl_GFvjj4kEvB8Lp1VTU6JEtHXM2BVL. Remaining business decision: if owner insists on physically erasing the archived record despite booking, design explicit historical anonymization/retention policy, requiring separate approval.

Older entries (v0.7.16 and earlier): `docs/archive/DEVELOPMENT_HANDOFF_to_v0.7.16.md`.

2026-12-22 · v0.8.12 (not deployed; database only): hub_call `analytics` op over site_visit_days/areas for the control center Visits screen; migration 20261222130000. See CHANGELOG.


## 2026-12-23 — Usage law

- `docs/USAGE_RULES.md`, `scripts/vercel-ignore.sh`, `ignoreCommand` in `vercel.json`. `docs/SITEMAP.md` and `docs/ROUTE_INDEX.md` reviewed: no page or route changed. Implemented and committed; nothing deployed.
- Next: after merge confirm in Vercel that a docs-only commit is skipped.
