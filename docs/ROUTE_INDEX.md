2026-12-22 review v0.8.11: `/` → welcome (signed out, or an invite link) or Today (signed in); new `/add` → Add a word (App, served by the index.html rewrite). The logo, Training Center's Home, and leaving Recall or Word Practice go to `/`.

2026-12-22 review v0.8.10: no route change.

2026-12-18 review v0.8.8: no new URL. An admin can switch off `/academy/practice`, `/academy/path`, `/academy/posts` (+ `/academy/posts/:id`), `/academy/about`, `/academy/contact`; a switched-off page opens `/academy` for non-admins (client side; server SEO unchanged). `/api/practice` gains action `analyze` (premium only).

2026-12-22 review v0.8.9: no route change.

2026-12-22 review v0.8.7: `/?lang=fa|sv|de` served by `/api/academy-page?root=1`; app screens, `/invite/*` and unknown addresses send `X-Robots-Tag: noindex, follow`; no new route.

2026-12-18 review v0.8.5: `/academy/resources` → client redirect to `/academy` while `ACADEMY_MARKETPLACE_VISIBLE` is false; noindex and out of the sitemap.

2026-12-18 review v0.8.4: no route change; `/api/practice` gains build parts `lesson` and `assess` and grade kind `compose`.

2026-12-18 review v0.8.3: new `/academy/practice` (client page, noindex, not in the sitemap); server endpoint `/api/practice` (POST, signed-in) is not a page.

2026-12-18 review v0.8.2: `/academy/courses`, `/academy/teachers`, `/academy/courses/:id`, `/academy/teachers/:id`, `/academy/levels`, `/academy/pricing` → client redirect to `/academy` while `ACADEMY_MARKETPLACE_VISIBLE` is false; server marks them noindex and leaves them out of the sitemap.

2026-12-02 review v0.8.1: new /ordberattelser tab (Training Center); server endpoint /api/ord (POST, signed-in) is not a page.

2026-11-26 review v0.7.29: no route change.

2026-11-25 review v0.7.28: no route change.

2026-11-25 review v0.7.27: no route change.

2026-11-25 review v0.7.26: no route change.

2026-11-25 review v0.7.25: no route change.

2026-11-25 review v0.7.24: no route change.

2026-11-25 review v0.7.23: /api/academy-page now returns the app shell (200, no-store) on any internal failure; no route change.

2026-11-25 review v0.7.22: no route change; guest bottom bar and admin Overview are in-page UI.

2026-11-25 review v0.7.21: `/api/academy-notify` (POST, teacher session token) sends lesson-published email; not a navigation entry. No page route change.

2026-11-25 review v0.7.20: Phase 0 restructuring only; no route change.

2026-11-22 production review v0.7.19, runtime commit `49c48096`: `/academy.html` redirects to `/academy`, and `/academy/my` provides My Courses/profile via UI state. Production HTTP check reached Persian Academy HTML; actual browser Back and user-device acceptance remain unverified. Documentation revision only.

2026-11-22 review v0.7.19: /academy.html → temporary server redirect → /academy, replacing meta-refresh-only behavior; fallback HTML remains. Verify query preservation, browser Back and live deployment.

2026-11-22 review v0.7.19: boot diagnostic only; no URL or Back changes. Production rolled back to v0.7.17; change unreleased.

2026-11-21 review v0.7.18: /academy signed-in home shows summary; /academy/my hosts My Courses and profile views, with navigation mode recorded in history state. Existing settings and /academy/admin role restrictions retained. No new URLs.

2026-11-21 review v0.7.17: homepage shortcuts use existing /, /academy/courses, /academy/teachers; settings links authorized admins to /academy/admin. Existing routes preserved; release pending.

2026-11-21 review v0.7.17 discovery: /academy adds links to existing /academy/courses, /academy/teachers and active detail routes. Existing Back and role restrictions retained; no new route. Release pending.

2026-11-21 review v0.7.17, branch feat/academy-reference-navigation-20261121: mobile bar links to existing /academy, /academy/courses and /academy/my and opens existing menu; no URL changes. Back behavior is unchanged; browser acceptance pending.

2026-11-21 review v0.7.16: /academy/admin > Teachers retains archived-only protected deletion action; new booking preflight and error UI without route changes. /academy/teachers public visibility unchanged. Pending CI/release verification.

2026-11-21 production route review v0.7.15 (commit 466896c0): / and /academy SSR SEO live; /academy/admin remains private/noindex with SEO audit and Teachers editor; /academy/courses/:id?lang=de missing authored German copy returns noindex, authored lang=fa remains indexable. /sitemap.xml returned 58 public URLs and no private or fake-language course links. No public route added. Deployment READY dpl_GFvjj4kEvB8Lp1VTU6JEtHXM2BVL.

2026-11-21 review (0.7.15, issue #65): no new URLs. /academy/admin > SEO & Google includes public metadata audit (admin role only). /academy/admin > Teachers supports archived-only permanent deletion with exact-name confirmation; FK dependencies block historical teacher removal. Course/teacher detail links retain original route; untranslated detail variants noindex, excluded from sitemap/hreflang. Validation/release pending.

2026-11-21 review (0.7.14, PR #67): / -> prioritized server SEO metadata route (overrides Vercel's static index.html) -> /api/academy-page?root=1. On metadata failure the function returns static index. /academy and other routes unchanged; /academy/admin stays noindex. Preview verification passed; production pending.

2026-11-21 review (0.7.13, PR #66): public routes unchanged; / homepage rewrite -> /api/academy-page?root=1 added with static fallback on metadata failure. /academy/admin remains private/noindex and contains SEO Manager tab without new route. Detail pages retain original URLs/canonical/hreflang; only published content appears in sitemap. CI and live deployment evidence pending.

2026-11-20 · 0.7.12 production: PR #63 merged as eb771b3513fe368f6cf7e1bc6678e1662a9109ce; deployment dpl_CL2CpgMFRsPAvP4eLbP87mB8mwKm READY with lingo3.com and www aliases, no alias error. Full npm test and production build passed. No schema or RLS change. Live signed-in roles and complete mobile acceptance remain unverified. Rollback: dpl_Fb2TZj7gdK1eUz8ntQnGP7C3atoW.

## 2026-11-20 — Academy group session count (app 0.7.12)

Teacher and administrator student planning counts completed group sessions during the student's current active membership, explicitly stating this is not an attendance record. Pagination covers history under existing row-level permissions. No schema or permission changes. Admin enrollment creation, suggested schedules, full role views, public Instagram/articles and audited permanent teacher deletion remain outstanding. Real signed-in role and mobile acceptance remain unverified. Route maps reviewed; URLs unchanged. Deployment pending.

2026-11-20 · 0.7.11 production: PR #62 merged as 6ae3c20f252969054276f16c0eb8d852b455334d; deployment dpl_Fb2TZj7gdK1eUz8ntQnGP7C3atoW READY with lingo3.com and www aliases, no alias error. Full npm test before final count change, focused React behavior, typecheck and final build passed. No schema or RLS change. Live signed-in roles and complete mobile browser acceptance remain unverified. Rollback: dpl_GWQzSw1PQrCrqsidGx6uRdHVEuYE.

## 2026-11-20 — Academy selected-student sessions (app 0.7.11)

Fixed the administrator classroom selector using the existing admin-authorized learning-space query instead of passing null to the teacher roster. Teacher/admin student planning shows the completed-private-lesson count and up to 200 recent private bookings for the selected student, course and teacher, and allows confirmed lessons to be marked completed. Fixed the removed-enrollment status filter. Existing RLS and schema unchanged. Group lessons and suggested session counts are not included. Administrator enrollment creation, full role views, public teacher Instagram/articles and permanent teacher deletion remain outstanding. Mocked React tests cover admin selection and session completion; signed-in live and full mobile acceptance remain unverified. Route map reviewed; URLs unchanged. Deployment pending.

2026-11-20 · 0.7.10 production: PR #61 merged as 9a8385194416effcfb4bc053f2326fd345e3d04c; deployment dpl_GWQzSw1PQrCrqsidGx6uRdHVEuYE READY and lingo3.com/www aliases attached without errors. Full npm test and build passed; role scenarios use mocked transport. Real signed-in and full mobile browser acceptance remain unverified. No database migration. Rollback deployment dpl_Fmb4ekXUwMyt4YGpb4UzAKvoW9DR.

## 2026-11-20 — Academy teacher editor (app 0.7.10)

Teacher selection, search and creation precede the editor; sectioned name, introduction, languages/courses, contact and account panels retain form state. Red confirmation deactivates without deleting teacher records. Enrollment status filtering, compact admin spacing and highlighted My Academy menu added. Existing schema and access controls unchanged. Administrator enrollment creation, suggested session tracking, comprehensive student/teacher impersonation and permanent teacher deletion remain unimplemented. Live signed-in role and complete mobile browser checks remain outstanding. Route URLs unchanged. Production verification pending.

2026-11-20 · 0.7.9 production: PR #60 merged as 25e78bde4874adaab3e85f5977ea2e77ce40215e; deployment dpl_Fmb4ekXUwMyt4YGpb4UzAKvoW9DR READY with lingo3.com and www aliases, no alias error. Full tests passed before final focused changes; article, UX, navigation, docs checks and final build passed afterward. Real-role and full mobile browser verification remains outstanding. No database migration. Rollback: dpl_CxpSMeEBtoA4EU6WqP8z7iwXMRw1.

## 2026-11-20 — Academy usability refinements (app 0.7.9)

Focused panels identify the selected course and display the next confirmed private lesson link; panel guidance is localized. Reduced routine help icons, added hover/focus and outlined green styling, moved learning articles under Learn, compacted enrollment rows, refreshed teacher profiles and added contact links. Common success feedback appears near the triggering action and clears after 1.3 seconds. A teacher can be deactivated through the existing editor; permanent deletion is not implemented. Public teacher article attribution and a dedicated Instagram field require a privacy-reviewed data contract. No database migration. Real-role and full mobile browser acceptance remain unverified. Group class sharing and session links use existing functionality. Sitemap and route index reviewed; URLs unchanged. Production verification pending.

2026-11-20 · 0.7.8 production: PR #59 merged as a4bb323553e6ca0fa003c3e4083ae05e7ad4aa9d; deployment dpl_CxpSMeEBtoA4EU6WqP8z7iwXMRw1 READY with lingo3.com and www aliases, no alias error. Full npm test and production build passed. Live public Persian course page and help control verified after reload; prior service worker initially showed cached content. Signed-in teacher/student/admin flows and complete mobile/tablet browser acceptance remain unverified. No schema changes. Previous rollback deployment dpl_74ibKKE4JTxaiAanKAiRstiodHNC.

2026-11-20 · App 0.7.8 · Academy UX redesign, branch feat/academy-ux-redesign-20261119, based on d13941b: route URLs unchanged. Personal/admin workspace panels and teacher tools use browser history state for Back; booking resumes after sign-in. Public and role-restricted access remains as documented below. Production verification pending.

2026-11-20 · UX redesign checkpoint, app 0.7.7, branch feat/academy-ux-redesign-20261119: no URL changes; new personal-space section selection is local state, not browser-history navigation. Unreleased, not deployed.

Reviewed 2026-11-19 · app 0.7.7 · deployed source e0a6466 (PR #58). Public guest routes, language continuity, Back, profile share and old-level redirect verified; role routes covered by tests, signed-in browser acceptance outstanding. See ACADEMY_RELEASE_2026-11-19.md.

2026-11-19 · 0.7.7 · reviewed 46e4ffe + demo-summary correction: route set unchanged; internal Academy navigation and share links preserve explicit lang. Back restores the original locale; App entry drops the Academy query.

2026-11-19 · Release 0.7.6 · PR #57 · reviewed merged source including 5752c9d; deployment pending.

Reviewed: 2026-11-19 · App 0.7.5 · docs-2026-11-19.1 · Base main `91fa6f742fa43cb3dc148d3d9318fca4b7e7c217`; leading comment only in `src/main.tsx`. No executable navigation/page/shortcut/Back changes; existing map retained.

2026-11-19 · v0.7.5 · reviewed bc38fb9 + release patch on feat/academy-student-workspaces-20261119. This section supersedes historic route descriptions below.

| Route | Access / behavior |
|---|---|
| `/academy/posts?lang=fa` (also en/sv/de) | Public learning articles, only published translation matching locale; category filter |
| `/academy/posts/:id?lang=fa` | Public stable article URL; available translation links; missing/unpublished translation returns server 404/noindex |
| `/academy/courses/:id?lang=…` | Public course introduction, syllabus, duration/price and offering teachers; booking retains teacher/course |
| `/academy/teachers/:id?lang=…` | Public teacher introduction, courses and anonymous free/busy calendar |
| `/academy/levels` | Compatibility redirect to `/academy/courses`; no menu entry |
| `/academy/my` | Authenticated; teacher roster → selected student → notes/messages/resources/homework/progress. Personal teacher desk; article editor; admin teacher/student switch. Own isolated demo student view. Noindex |
| `/academy/admin` | Admin only: users, enrollments, impact-checked course closure/teacher transfer, editors. Noindex |
| `/sitemap.xml` | Public dynamic XML, public course/teacher URLs and published article translations only |
| `/api/academy-page` | HTML/XML rendering endpoint, anonymous reads only; not a navigation entry |

Back: directory/detail links use shared SPA history, browser Back restores previous route. Article translation URLs preserve article identity. Post Studio lives inside Teacher Space (admins can select Teacher Space); student sharing stores a snapshot without publishing the draft. Existing App routes and single shared auth session remain unchanged. Reviews are prepared but disabled; domain-email delivery remains unconfigured, not active.

2026-11-18 release verification: production source f9c8408bb3fa3032f6d4e77413b56df430d2fffb, deployment dpl_B6U7WtmEWWveDn1ugR2yUkQfa3zf. Vercel build completed in 41s; live lingo3.com serves index-CIUEiV-3.js / Academy-67xfYk_A.js containing new admin roster, group scheduling and calendar RPCs. Admin/my/teachers routes returned HTTP 200. PR #56 is draft; source not merged to main. New signed-in/viewport browser E2E remains unverified: local Chromium failed with socket Operation not permitted. SQL fixture cleanup verified zero test users. This delivers roster/scheduling foundation, not all remaining Academy scope.

2026-11-18 · v0.7.5 · branch feat/academy-class-management-20261118, source base 6b00c4 + current patch. This entry supersedes older release-status entries below. Seven new migrations (20261118172726–20261118220631) applied successfully. Frontend source f9c8408 deployed; see release verification above.

Navigation review: no top-level routes removed or added. /academy/admin → collapsed Users/access (paged search, teacher profile, admin grant/revoke, user enrollments), Students/enrollments (assign, pause, activate, complete, reversible remove), Course editor/list, Teacher editor/list → assigned courses and students. /academy/my → collapsed Classes/schedule → membership requests, one-time/daily/weekly sessions, attendance, cancellation requests, meeting links and notifications. Admin teacher view can manage existing group classes. /academy/teachers → request lesson dialog → sanitized free/busy calendar, occupied options disabled; existing student classroom has teacher calendar. Teacher workspace retains single and recurring weekly availability. Browser Back routes unchanged; inline details expand/collapse without history entries. New group UI implemented in this branch; advanced makeup/shared group coursework remain planned.

2026-11-18 · v0.7.5 · based on 41e49ac. Training Center now links to /academy alongside its activities. Online navigation requests fresh HTML; offline navigation can use the precached app shell. No route removed.

2026-11-18 · v0.7.5 · Academy navigation, based on 70a0f9a. Groups open with click, tap or keyboard, stay open during pointer movement, and close with selection, outside click or Escape. Mobile uses one column. Routes and browser Back behavior unchanged. Preview release only until required Supabase migrations are verified.

2026-11-18 · v0.7.5 · Teams/Zoom manual meeting links, based on 5b4d1fc. /academy/my Teacher Space has private reusable links and per-booking primary/backup selection; Student Space displays participant links for confirmed/in-progress bookings. Paths and Back behavior unchanged. Apply 20261118050000 then 20261118131500 before production deployment. Supabase rehearsal confirmation expired. Automatic provider creation and embedded video remain pending.

2026-11-18 · v0.7.5 · reviewed 8e3a388 and role-view patch. /academy/my offers Student Space and Teacher Space to admins. Other signed-in accounts see their own role view. Opening a classroom from Admin Studio selects Teacher Space. URLs and browser Back behavior are unchanged.

2026-11-18 navigation acceptance review · v0.7.5 · source cd4d705 + navigation/UI patch (feature branch). Paths unchanged. Login and booking are same-URL history overlays: Back/Escape/Close dismiss, Forward restores; successful login consumes login overlay; successful booking replaces overlay with /academy/my. Product navigation discards overlay state. Settings remains same-URL history overlay. No new active production feature.

2026-11-18 follow-up route review · version 0.7.5 · source 5fcd5da + preference/sharing integration patch. No paths, entries, roles or Back behavior changed; existing map verified against App.tsx, Academy.tsx and AcademyBridge.tsx. Feature branch only; not production-live.

2026-11-18 source review · version 0.7.5 · branch fix/academy-complete-workflows-20261118; base main 91fa6f7. Reference: src/App.tsx, src/academy/*, src/ui/Landing.tsx, src/ui/AcademyBridge.tsx. Implemented in feature source; NOT production-live. No top-level route added/removed. / is now the compact App + Academy introduction; the legacy /showcase.html remains available but is not embedded on the homepage. Academy Settings is a same-route overlay: browser Back/Escape closes it. App shortcuts support ?academyLang=<code>; grammar resource import additionally uses ?academyResource=<resource-id>. These query parameters preserve personal learning-language settings. Shared notes/homework/messages are reachable from the selected classroom for both students and active assigned teachers. Admin Studio lists all enrollment statuses and opens the chosen classroom. Tests-only scripts/qa paths are not production routes. Planned provider integrations remain labelled planned.

Reviewed: 2026-11-17 · Version 0.7.5 · Code: merged PR #53 and #54; main `a5a2c9c8338dcb9f2ea1ab90f9e110a49f338d32` (`src/App.tsx`, `src/academy/*`, `src/ui/GrammarManager.tsx`).

Current review: App and Academy share one session. App has a primary Academy tile; Academy has a direct App shortcut. Browser Back/Forward uses SPA history. Teacher dashboard is restricted to linked teachers; Admin Studio requires admin access. Student learning data requires sign-in and enrollment. Native date/time inputs retain labels; editable text fields show guidance. No route was added or removed in this QA release.

| Academy route | Entry / access | Back |
|---|---|---|
| `/academy` | Welcome, App Academy tile, Academy brand | Browser history |
| `/academy/path`, `/academy/courses`, `/academy/teachers`, `/academy/levels` | Learn menu and Home buttons; public | Home or browser history |
| `/academy/my` | My Academy menu; sign-in for student/teacher data | Academy Home or browser history |
| `/academy/admin` | Admin Studio; admin only; non-admin falls back to personal page | Academy Home or browser history |
| `/academy/about`, `/academy/pricing`, `/academy/resources`, `/academy/contact` | About menu; public | Academy Home or browser history |
| `/academy.html` | Legacy compatibility redirect to `/academy` | Normal history |

Previous review history follows; current route descriptions above supersede older Academy snapshots.

2026-11-17 release QA update — branch `feat/academy-role-dashboards-20261117`. Responsive review covered phone, portrait tablet and laptop breakpoints in source: Academy navigation now collapses through 860px, mobile controls have 46px minimum touch height, tablet learning grids remain two-column where space permits, cards wrap long URLs/text safely, and form fields now include example placeholders/guidance (native date/time fields use explicit labels/title because browsers do not render reliable placeholders). The production Supabase migration `20261117211500_academy_role_dashboards.sql` was dry-run in a transaction and then applied successfully. Verified: Academy languages, session summaries and test-results tables; test-results RLS with policies; admin user lookup; privacy-safe teacher calendar; Control Center Academy RPCs; canonical resource kinds. Security Advisor showed only the expected guarded SECURITY DEFINER exposure for the new connector/RPC functions and no new missing-RLS or mutable-search-path finding. Control Center CI is green; Lingo3 latest CI is still pending GitHub runner at the time of this documentation commit. Vercel deployment attempt is currently blocked by Free plan daily deployment quota (HTTP 402 api-deployments-free-per-day), so production UI is not yet claimed live.

2026-11-17 · Academy role-dashboard implementation (branch `feat/academy-role-dashboards-20261117`, not deployed): App primary navigation now includes an Academy mosaic tile. Academy `/academy/my` becomes role-aware: normal authenticated users see a compact per-language student dashboard; linked teachers see the Teacher workspace instead of the student dashboard; admins retain management access. Student cards surface progress, last/next session, latest teacher note, open homework, note count, latest test result foundation, plus App shortcuts to `/words` and `/grammar`. Teacher workspace surfaces profile/contact/course context, weekly free/booked slots with student labels, students, progress/plans, lesson/grammar/link resources and homework. Admin Studio gains secure user search/selection for teacher linking. Database migration `20261117211500_academy_role_dashboards.sql` is prepared but NOT applied; it adds test-result history, expands resource kinds, admin-only user lookup, and token-guarded Control Center Academy operations. No production deployment or database change was performed in this batch.\n\n2026-11-17 · Academy routed-pages + theme review: `/academy` is Home; dedicated SPA routes now exist for Path, Courses, Teachers, Levels, My Academy, Admin, About, Pricing, Resources and Contact. All retain the one shared Supabase SessionState and keep App Dexie out of Academy. Academy defaults to Light theme and offers a persisted Light/Dark toggle. Browser Back/Forward follows Academy route history.\n\n2026-11-17 · Academy Google OAuth return hardening: Academy and App continue to use one shared Supabase account/session. Google OAuth now returns through the established root `/` redirect and stores a short-lived same-tab intent for `/academy`; after Supabase restores the shared session, App performs same-document navigation back to `/academy`. No separate Academy Google OAuth client/domain is required. Email/password login remains in-place in the Academy modal. No top-level route was added or removed; browser Back behavior is unchanged after the post-auth product restore. Reviewed against `src/auth/useSession.ts`, `src/App.tsx`, and `src/auth/SignIn.tsx`.\n\n2026-11-17 · Academy responsive/i18n route review (fix/academy-mobile-german-20261117). Route set is unchanged: `/academy`, compatibility `/academy.html`, shared `/`, and existing App routes. Mobile Academy navigation is now a collapsible sticky menu; Learn/My Academy/About section targets and browser Back/Forward behavior are unchanged. Added DE as a full Academy UI locale and German as a selectable learning subject; no new route was introduced.

2026-11-17 · App/Academy session-safe navigation review (fix/shared-auth-session-app-academy-20261117). No new URL added. /academy remains Academy and / remains App/Welcome. Product switches from Welcome, App Home bottom Academy card, embedded showcase and Academy's Lingo3 App menu now use same-document history navigation to preserve one Supabase client/session lifecycle. /academy.html remains compatibility redirect. Browser Back/Forward continues through history entries. Full external/OAuth redirects remain normal document navigation.

2026-11-17 · Development-memory documentation review (docs/ai-development-memory-20261117). Route index reviewed against current production/runtime code; no URL, menu, shortcut or Back behavior changed in this batch. Work is documentation/CI governance only: docs/AI_CONTEXT.md, docs/ACADEMY_ROADMAP.md, docs/DEVELOPMENT_HISTORY.md and check:docs. Existing /academy and App routes remain unchanged.

2026-11-17 · Academy real MVP route/function review (feat/academy-real-mvp-20261117). No new top-level URL was added. /academy now hosts the complete Academy public + authenticated MVP in-page sections. #teachers opens real booking flow only for active teachers; #personal-space hosts Student and linked-Teacher workspaces; #admin-studio remains admin-only. Internal teacher calendar/availability, sessions, Learning Space, resources/homework and messages are authenticated data flows, not separate public routes. /academy.html continues redirecting to /academy; / and /showcase.html continue to offer App/Academy entry. Sticky grouped menus retain auto-close-on-other-open, selection and mouse-leave behavior. Browser Back remains normal history; ↑ returns to top. External-provider functions remain planned and are not represented as active routes.

2026-11-17 production verification — Academy stability/navigation audit: PR #46 merged as 6c2cc4e2a608b1df5981176d653a3ba87eeb26ed. Production deployment dpl_9VQZnpcHGLc9XpqN6DMXYztcxtvb is READY with aliasError null and aliases lingo3.com, www.lingo3.com, lingu3.vercel.app and Vercel main aliases. Live checks: /, /academy, /academy.html, /showcase.html and /showcase.js all HTTP 200; /academy.html redirects to /academy; showcase links to /academy; served showcase.js has no ResizeObserver or resize feedback listener and contains height de-duplication. Main fixes: Academy is routed before LingoApp so App Dexie/IndexedDB lifecycle does not run on /academy; Welcome iframe resize feedback removed; dead legacy Landing implementation removed; grouped Academy menus auto-close on another menu, section selection and mouse leave; typography normalized; personal Learning Spaces scoped to current student and admin interest queue filtered/capped. Added docs/LINGO3_APP_ACADEMY_GUIDE.md and check:academy regression coverage. Physical Chromium click E2E remains unavailable from this environment because external browser navigation is blocked with ERR_BLOCKED_BY_ADMINISTRATOR; no physical-browser claim is made. Existing unrelated api/grammar-examples.ts TypeScript diagnostics still appear in Vercel post-build logs but do not block the READY deployment.

2026-11-17 · Academy stability/navigation hardening (fix/academy-stability-navigation-20261117). Reviewed App/Academy/Welcome routing and repeated-entry risk. Key fix: /academy is now routed by top-level App() before LingoApp mounts, so Academy no longer opens the App Dexie database or starts App-only local DB lifecycle. Welcome iframe resize feedback loop removed (no child ResizeObserver/window-resize height echo); parent ignores <=2px height churn. Unreachable legacy Welcome implementation removed from Landing.tsx to reduce bundle/work on repeated entry. Academy top grouped menus now close when another opens, after section selection, and on mouse leave. Academy typography normalized (hero/section/card sizes reduced from oversized ranges). Academy personal Learning Spaces are now scoped to the logged-in student's rows even for admin users; admin pending enrollment query is filtered to interested and capped at 200. Added docs/LINGO3_APP_ACADEMY_GUIDE.md and npm run check:academy regression checks. No route removals; /academy.html remains compatibility redirect. External provider integrations unchanged.

2026-11-17 production verification: Academy expansion from PR #45 is live from code commit 804626e37287cfaea8b69fb2b1cd8c00b160162e. Vercel production dpl_GQ6z1sMazzybrF8fXyYc84tcCtPp is READY and mapped to lingo3.com. Live HTTP checks: /academy -> SPA shell 200 with current production asset; /academy.html -> compatibility redirect page to /academy; / -> shared Lingo3 shell 200. Supabase live verification: 6 active starter courses, 0 active teachers (intentionally no invented teacher profiles), 0 enrollments/learning spaces/bookings before real user activity. Sitemap/route behavior reviewed against production.

2026-11-17 · Lingo3 v0.7.5 · Academy platform expansion (feat/academy-platform-phase1-3-foundation-20261117). Verified implementation reference: src/academy/Academy.tsx, src/academy/academy.css, src/App.tsx, src/auth/SignIn.tsx, public/showcase.html, public/academy.html, Supabase migrations 20261117133000/134000/140500. /academy is now the interactive Academy route using the shared Lingo3 Supabase session; legacy /academy.html redirects to /academy. Public Academy: compact sticky grouped navigation, Find Learning Path hero, EN/SV/FA full UI switching with Persian RTL, DB-backed course catalogue and topic lists, formats (1-to-1 online, online group up to 3, offline introduction), teacher directory, teacher contact fields (email/phone/Teams chat/Teams call/Telegram), assigned teacher courses, level guide, About/How/Pricing/Resources/Contact, trial request. Personal space: student enrolments, teacher assigned courses, private Learning Space progress and notes. Admin-only Studio (user_settings.is_admin): create/edit multilingual courses, delivery modes, pricing, Telegram; create/edit teachers, picture/intros/languages/levels/specialties/contact, link teacher account, assign courses; review interested enrolments, assign teacher, activate enrolment and create Learning Space. Active capabilities are DB/RLS-backed. No fake teachers are seeded. Automatic Teams meeting creation, provider calendar availability, payments, video hosting, file upload/homework/test engines and realtime shared notebook are NOT claimed active; links/data fields and secure platform foundations exist for later provider integrations. Browser Back works normally; fixed ↑ button returns to top; sticky header compacts while scrolling.

2026-11-17 Academy routing correction (fix/separate-academy-route-and-root-welcome-20261117): root / is now the shared Welcome gateway for both Lingo3 App and Lingo3 Academy, including returning/signed-in browser users. Enter App continues into the existing app/session flow; Enter Academy navigates to the standalone static /academy.html. vercel.json SPA rewrite now excludes academy.html, showcase.html and PWA/static metadata; Workbox navigateFallbackDenylist also excludes Academy/showcase so the App service worker cannot replace them with index.html. Existing internal app routes remain unchanged. This fixes Academy links opening the App and ensures both destinations are visible from the same Welcome.

2026-11-17 Welcome dual-entry visibility fix (fix/welcome-dual-entry-visible-20261117): the real first-visit Welcome React screen (src/ui/Landing.tsx at /) now renders two always-visible top-level entry cards before the showcase iframe: Lingo3 App calls the existing open/session flow; Lingo3 Academy navigates directly to /academy.html. This removes reliance on controls inside the embedded /showcase.html iframe. Existing showcase links remain as secondary entries. No workspace route changes. Back from Academy returns normally through browser history or Welcome link.

2026-11-17 Academy specification integration (feat/academy-two-entrances-20261117): /academy.html now mirrors the uploaded Online Teaching Platform structure at public-site level: How it works; courses/formats; CEFR levels/placement placeholder; verified-teacher directory placeholder; pricing/package model; real email-based trial/meeting enquiry; local-only My Notes; Learning Space architecture (overview/progress, session history, homework/materials, tests/results, shared notebook, vocabulary/flashcards, messages, calendar); Student/Teacher/Admin portal architecture; sample Practice; resources; references; contact/legal readiness. Live vs planned capabilities are explicitly labelled. No production Academy auth roles, DB Learning Space, calendar slot engine, payments, video, teacher records, or RLS are claimed as implemented. Welcome remains dual gateway App → / and Academy → /academy.html. Back behavior is browser history plus Welcome link. Code review reference: public/showcase.html + public/academy.html, commit 3623fe8.

2026-11-17, feat/academy-two-entrances-20261117: Welcome /showcase.html now has two equally visible entry cards: Lingo3 App → / (existing auth/workspace), Academy → /academy.html (top-level navigation from iframe). Academy adds #booking email-based enquiry (not confirmed booking) and #notes local-only save/export; #teachers no verified trainers, #courses formats planned, #practice sample questions. No shared Academy account data, teacher calendar, live meeting, or payment implemented. Back uses normal browser history; return Welcome link available. Reviewed public/showcase.html and public/academy.html. Deployment/browser functional checks pending.

2026-11-17 Academy follow-up (branch feat/academy-website-navigation-20261117): Welcome iframe Academy links now use target=_top to navigate the whole browser. /academy.html opens directly with no required language selection; UI language selector remains optional; #teachers lists only verified instructors (currently none), #courses shows planned formats, #practice provides browser-local interactive sample questions, #resources is planned material, / routes to existing Lingo3 sign-in. No teacher booking, payments, authenticated Academy classroom, or database persistence. Existing app routes unchanged. Browser Back returns to prior page; Academy Welcome links /showcase.html. Review code: public/showcase.html, public/academy.html.

## 2026-11-17 — Academy public route
Reviewed 0.7.5, branch feat/academy-foundation-20261117. /showcase.html now links to /academy.html and existing / app. /academy.html is a static, responsive public page; internal anchors #match, #courses, #resources, #contact; Welcome links back to /showcase.html; Lingo3 Login links to existing / app auth gate. Language selectors are local-only; they do not save profile data or assign a trainer. Course cards and resources are explicitly planned, not active. Existing workspace routes and Back behavior unchanged.

# Lingo3 — route index

Reviewed: 2026-11-09. App version: 0.7.5.
Code reference: base main `dfa536ed7197aa7de6aa3698859f79cb5adcbb56`; branch `feat/review-card-removal`; `src/ui/Training.tsx`, `Review.tsx`, `WordCard.tsx`, `src/App.tsx`.
Review scope: highlighted information button opens full native/active-learning-language details from Word Practice and Recall. Bottom Remove offers tests-only suspension (manual practice retained) or personal-list soft removal; shared bank retained. Restore to tests available for suspended words. Detail Back returns to the current activity; recall removal skips the word without grading/counting it. Paths/primary menus unchanged.


## Workspace routes

| Path | Internal tab / screen | Entry | Back / return |
|---|---|---|---|
| / | add / AddWord | Logo, Add a word primary tile, Home/exit actions | Browser tab history |
| /training-center | training-center / TrainingCenter | Primary tile, child return link | Home → / |
| /words | browse / Browse | Training Center + sibling navigation | Training Center link; browser history |
| /grammar | grammar / GrammarManager | Training Center + siblings | Training Center link; browser history |
| /read | read / StoryMode | Training Center + siblings | Training Center link; browser history |
| /library | library / ReadingLibrary | Training Center + siblings (Reading Library) | Training Center link; browser history |
| /ordberattelser | ord / Ordberattelser | Training Center + siblings (Ordberättelser) | Training Center link; browser history; calls /api/ord |
| /review | training / Training | Training Center + siblings | Home/exit → /; browser history |
| /recall | review / ReviewTab | Recall test primary tile | Exit resets review session and returns to / |
| /translate | translate / Translate | Primary tile | Other primary tiles; browser history |
| /settings | settings / SettingsPanel | Primary tile | Other primary tiles; browser history |

Workspace sign-in is enforced by App when authConfigured and no session. State changes push a history entry with lingo3Tab and TAB_PATHS; popstate restores valid tabs. Trailing slashes are normalized for route selection. Unknown/non-screen entry paths initialize the Add screen while preserving the initial URL until a navigation occurs. Do not invent dedicated login, profile or admin URLs: those are conditional/nested components.

## Public and conditional routes

| URL / condition | Behavior | Navigation |
|---|---|---|
| /showcase.html | Static public showcase | Header/footer anchors and App Login/Open app |
| /privacy | Privacy before session gate | Explicit Back pushes / |
| /invite/<name> | Parsed inviter-aware landing | Open clears invite URL to /; current entry/session logic retained |
| First visit, signed out | Landing | Open app → session gate |
| Auth configured, signed out | SignIn | Existing authentication flow |
| Recovery session | ResetPassword before Workspace | Done ends recovery and resumes Workspace |

Public aliases/first-visit behavior remain subject to existing service-worker/server configuration; no deployment routing change is part of this batch.

## API inventory (not pages)

Existing handlers, verified by repository paths: /api/expand, /api/translate, /api/story, /api/tts, /api/grammar-examples, /api/ai-status. Authentication, rate limiting and provider behavior are governed by their existing handlers; this review does not certify all endpoint behavior.

Shared-bank RPC `lookup_shared_expansion` is called before AI by src/ai/expand.ts when no hint/partner is supplied. The new 200-concept batch covers all eight supported languages. Stored form keys removed repeated morphology parsing: anonymous database samples measured 13–68 ms; eight real HTTPS inflection lookups parsed correctly. Network timing is separate (one initial cold HTTPS request took 7.228 seconds; the seven warm requests took 155–415 ms). The client still waits 1.8 seconds before its server fallback; hints/paired words intentionally request custom context. No new navigation entry is required.

## Status

All listed workspace/public entries are implemented in reviewed source. No new planned feature is represented as an active route. The bank admin UI has no new route in this change; query performance was improved within the existing RPCs. Existing compatibility paths are retained intentionally; no links or pages were removed. Signed-in visual/browser Back testing was not performed in this data-only task.

2026-12-22 review v0.8.12: no route change (database migration only).
