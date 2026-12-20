-- Daily practice: teaching notes (kind 'note') in the practice journal. Additive: widens the kind check only.
alter table public.practice_items drop constraint if exists practice_items_kind_check;
alter table public.practice_items add constraint practice_items_kind_check
  check (kind in ('word', 'tap', 'mistake', 'topic', 'session', 'profile', 'note'));
