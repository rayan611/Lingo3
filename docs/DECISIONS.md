# Decision log (for humans and AI agents)

Newest first. One entry per standing decision: what, why, and what it means for the next change. Do not reverse an
entry without the owner's say-so; add a new entry that supersedes it instead. Current-state detail lives in
`docs/DEVELOPMENT_HANDOFF.md`, chronology in `docs/DEVELOPMENT_HISTORY.md`, remaining work in `docs/ACADEMY_ROADMAP.md`
and `docs/ACADEMY_IMPROVEMENT_PLAN.md`, UI rules in `docs/UI_STANDARDS.md`.

## D-16 · 2026-12-22 · The App opens on Today
Signed-in people land on Today at `/`, not on the welcome page or the empty Add form; Add a word is `/add`. Chosen by the
agent under the owner's "make the improvements you think are right", so the owner may still reverse it. Today reads
Academy practice days from `practice_items`; the Academy still never opens Dexie (D-04). **Consequence:** a new daily
activity adds its days to the shared streak in `src/ui/Today.tsx` instead of starting a second one.

## D-15 · 2026-12-22 · Visits are counted by our own cookieless counter
Visitor numbers come from two Supabase functions (`record_site_visit`, `admin_site_visits`), not from Vercel Web Analytics
or another product: no extra Vercel meter, no third party, no consent banner for a stored identifier. Only daily totals are
kept; daily hashes are deleted. **Consequence:** visitors cannot be de-duplicated across days, so "Visitors" for a longer
period is the sum of its days; do not add a persistent identifier without the owner's decision and an updated `/privacy`.
A new top-level section needs a value in `visitArea` and in the `site_visit_areas` check constraint.

## D-14 · 2026-12-18 · Admin switches, premium AI by admin grant, sections for articles
Academy sections, practice options and the premium model live in one settings row (`academy_site_settings`) that
defaults to "everything on", so a missing row never hides anything; admins always see every section. Premium AI is a
per-user flag (`user_settings.ai_tier`, guarded like `is_admin`) set only by an admin until a payment provider is
chosen; premium means Claude first with the free providers as backup, plus the journal analysis. Articles belong to a
section (`academy_posts.section_id`), sections have at most one level of sub-sections; `category` keeps the main
section's slug for older readers. Word-bank imports never execute JavaScript. **Consequence:** a new Academy page that
can be switched off goes in `SECTION_IDS` and `SECTION_OF_PAGE`; payment work should set `ai_tier` through a checked
function, not from the client.

## D-13 · 2026-12-18 · Academy practice keeps its own data and schedule
Academy may not read Dexie (D-04), so daily practice stores everything in one owner-only table `practice_items` and
reads App words from the synced `concepts`/`entries`/`cards` tables. Practice words follow their own 1/3/7/14-day
review; App FSRS lapses only raise a word's priority, and practice never writes to App cards. Model calls reuse the
existing story (20/h) and translate (60/h) buckets. **Consequence:** do not write practice results into `cards`; a new
practice kind is a new `kind` value (update the check constraint additively).

## D-12 · 2026-12-18 · Courses and teachers are hidden, not removed
Owner request: no course or teacher screens for visitors or students for now, but keep the data. One switch,
`ACADEMY_MARKETPLACE_VISIBLE` in `src/academy/visibility.ts`, gates every visitor/student entry point and the server
sitemap/indexing; tables, rows, Admin Studio editors and teacher workspaces stay. **Consequence:** new visitor/student
links to courses, teachers or pricing must check the switch; tests read it and cover both states. Do not drop tables
or delete rows because of this decision. **2026-12-18 extension:** the owner asked that nothing of courses, teachers or earlier courses stays visible, so the switch also hides the signed-in class summary, `/academy/resources` and the student/teacher space on `/academy/my` (replaced by the practice report); Admin Studio stays.

## D-11 · 2026-11-26 · Three ways to create the teacher–student link, one result
(1) Admin assigns a student to a course and teacher (`academy_admin_assign_student`); (2) the student requests a trial/lesson and suggests up to three times, the teacher confirms one; (3) the teacher fixes repeating lessons for a student (`academy_teacher_schedule_student`). All end in an enrollment, a learning space and confirmed bookings. A single suggested free slot is reserved immediately; several suggestions reserve nothing until confirmed. **Consequence:** do not add a fourth path; extend these. The limit of three suggestions is in the column check and the UI (`MAX_OPTIONS`).

## D-10 · 2026-11-25 · The level check is an estimate, two languages, no account
Swedish and English only (12 questions each, three per step A1–B2); a step counts when two of three are right and every lower step passed; the result is stored on the device and shown as an estimate a teacher confirms. More languages need questions written by a teacher of that language, not generated. **Consequence:** add a language by adding to `placementQuestions.ts` and keeping `scripts/check-placement.ts` green.

## D-09 · 2026-11-25 · Reviews exist but are off until an admin switches them on
`academy_features.reviews_enabled` (default false) gates reading and writing. Writing goes only through `academy_review_action` (needs a completed lesson); reading is by policy; the API never exposes reviewer ids or booking ids (column grant). **Consequence:** do not grant more columns; changing the policy needs the same checks as any RLS change.

## D-08 · 2026-11-25 · UI changes are ratcheted, not rewritten
The Academy stylesheet carries historical debt. `scripts/check-ui-standards.mjs` freezes the counts (hex colours,
`!important`, odd breakpoints, repeated `.academy-nav.is-open`) as ceilings that may only fall. New work uses `--ac-*`
tokens and the shared components. **Consequence:** lower a ceiling in the same change that removes debt; never raise one.

## D-07 · 2026-11-25 · One design direction: calm, light, card-based
Option A of the redesign proposal, chosen by the owner: one primary colour (`--ac-primary`), soft neutrals, solid
buttons, one card style, bottom bar on phones, three-level menus at most. No gradients, no gold highlight.
**Consequence:** see `docs/UI_STANDARDS.md`; new screens follow it, old screens migrate screen by screen.

## D-06 · 2026-11-25 · The phone menu is a fixed sheet; its ancestors must not filter
The open menu is `position: fixed` above the bottom bar. An ancestor with `backdrop-filter`, `transform` or `filter`
becomes its containing block and pushes it off-screen (this broke the menu until v0.7.23). **Consequence:** the header is
opaque at ≤ 860 px; a test and the UI check guard it.

## D-05 · 2026-11-25 · Refreshing an Academy page must never end on an error page
`api/academy-page.ts` renders crawlable HTML for search engines. On any failure it now returns the plain app shell
(HTTP 200, `no-store`); sighted users see a loading indicator instead of the unstyled crawl text. **Consequence:**
anything added to that handler must be inside the same `try`, and database calls keep a short timeout (4 s).

## D-04 · 2026-11-25 · Lesson words reach the student through the App's own vocabulary, not a second system
A teacher publishes through `academy_publish_lesson` (the only write path; nothing is visible before publishing). The
App pulls published rows after sign-in and on tab focus and writes them with `installLessonWords` into the list
"From my lessons" using `seedId = lesson:<row id>`. Duplicates are prevented by `seedId` (including removed words) and by
headword. **Why:** the App already owns scheduling (one FSRS card per word per language); a parallel
`student_word_cards` table would split review history. **Consequence:** changes to delivery edit `src/seed/lessonWords.ts`
and `scripts/check-lesson-words.ts`; the Academy still never opens Dexie.

## D-03 · 2026-11-25 · Academy code is split by loading cost, translations live in data files
Portal, admin users, lifecycle, SEO manager and article studio are lazy chunks (`lazyScreen`); UI strings in `copy.ts`,
defaults in `constants.ts`, the locale type in `types.ts`; in-app dialogs replace browser pop-ups (`AcademyDialogs.tsx`);
time zones go through `time.ts`. Source-text checks ignore whitespace (`scripts/lib/loose-source.mjs`). **Open:** the
two giant components (`Academy.tsx`, `AcademyPortal.tsx`) are still single files; split them by role when touching them.

## D-02 · 2026-11-25 · Migrations are additive, applied to the Lingo3 project, with an undo file
New SQL goes in `supabase/migrations/<timestamp>_<name>.sql`, an undo in `supabase/down/<same name>.sql`, applied through
the Supabase connection, then advisors are checked. Writes to new tables go through `security definer` functions with
`set search_path=''`. **Consequence:** never edit an applied migration; add a new one.

## D-01 · 2026-11-25 · `main` does not deploy by itself; production is created by hand
`vercel.json` sets `git.deploymentEnabled.main: false`, so a push to `main` only makes a preview (behind Vercel
Authentication). Production is made by creating a production deployment from the `main` commit (Vercel MCP
`create_deployment` with `target: production`, `gitSource` = the commit) and then checking `/version.json` on lingo3.com.
Previews use the **production** database. **Consequence:** record the deployment id and the rollback target in
`CHANGELOG.md` for every release; verify the live version, never assume it.
