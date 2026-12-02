-- Ordberättelser (Training Center): the reader's saved texts, flashcard deck and
-- progress follow the account.
--
-- One additive table. `kind` is 'story' | 'card' | 'state'; `payload` is the row
-- as the app holds it. Last-write-wins on `updated_at` (the edit's own time),
-- pulled on `synced_at` (the server's clock), like the main sync.
-- Nothing existing is touched; a client that does not know this table ignores it.

create table if not exists public.ord_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('story', 'card', 'state')),
  id text not null check (char_length(id) between 1 and 200),
  updated_at timestamptz not null,
  deleted_at timestamptz,
  synced_at timestamptz not null default clock_timestamp(),
  payload jsonb not null,
  primary key (user_id, kind, id)
);

create index if not exists ord_items_user_synced_idx on public.ord_items (user_id, synced_at);

create trigger stamp_synced_at before insert or update on public.ord_items
  for each row execute function public.stamp_synced_at();

alter table public.ord_items enable row level security;

create policy "ord items owner" on public.ord_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.ord_items from anon, authenticated;
grant select, insert, update, delete on public.ord_items to authenticated;

-- Rollback (loses the synced copy only; every device keeps its local data):
--   drop table if exists public.ord_items;
