-- Daily practice (Academy "Today's practice"): the learner's practice word list,
-- practice journal (mistakes, roadmap, sessions, profile) and words tapped while
-- reading, in one owner-only table.
--
-- kind: 'word'    a word in the practice list (status, review interval, mistakes)
--       'tap'     a word tapped in Reading Library / Ordberättelser
--       'mistake' a recurring mistake with its type, example and next review
--       'topic'   a roadmap topic (grammar point) and its status
--       'session' one day's practice (minutes, score per skill)
--       'profile' level, preferred minutes, explanation language
-- `lang` is the language practised ('sv' first). Additive: nothing existing changes.

create table if not exists public.practice_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  lang text not null check (char_length(lang) between 2 and 8),
  kind text not null check (kind in ('word', 'tap', 'mistake', 'topic', 'session', 'profile')),
  id text not null check (char_length(id) between 1 and 200),
  updated_at timestamptz not null default now(),
  payload jsonb not null check (pg_column_size(payload) <= 16384),
  primary key (user_id, lang, kind, id) -- also serves lookups by (user_id, lang, kind)
);


alter table public.practice_items enable row level security;

create policy "practice items owner" on public.practice_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.practice_items from anon, authenticated;
grant select, insert, update, delete on public.practice_items to authenticated;
