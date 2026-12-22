-- Visitor statistics for Admin Studio (additive). Cookieless: nothing is stored on the visitor's device and no IP
-- address, user agent or account id is stored here. A visitor is a hash of (random salt of the day, IP, user agent);
-- salts and hashes are deleted after the day is over, so one person cannot be followed from day to day.
create table if not exists public.site_visit_days (
  day date primary key,
  visitors integer not null default 0,
  visits integer not null default 0,
  views integer not null default 0
);
create table if not exists public.site_visit_areas (
  day date not null,
  area text not null check (area in ('home','app','academy','articles')),
  views integer not null default 0,
  primary key (day, area)
);
create table if not exists public.site_visit_salts (
  day date primary key,
  salt text not null
);
create table if not exists public.site_visit_seen (
  day date not null,
  visitor bytea not null,
  last_seen timestamptz not null,
  views integer not null default 1,
  primary key (day, visitor)
);
alter table public.site_visit_days enable row level security;
alter table public.site_visit_areas enable row level security;
alter table public.site_visit_salts enable row level security;
alter table public.site_visit_seen enable row level security;
-- No policies and no grants: only the two functions below reach these tables.
revoke all on public.site_visit_days, public.site_visit_areas, public.site_visit_salts, public.site_visit_seen
  from public, anon, authenticated;

create or replace function public.record_site_visit(p_area text)
returns void language plpgsql security definer set search_path='' as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ua text := coalesce(h->>'user-agent', '');
  ip text := coalesce(h->>'cf-connecting-ip', split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1));
  t timestamptz := now();
  d date := (t at time zone 'Europe/Stockholm')::date;
  s text;
  v bytea;
  new_visitor boolean;
  prev timestamptz;
  n integer;
begin
  if p_area is null or p_area not in ('home','app','academy','articles') then return; end if;
  if ip = '' or ua = '' or ua ~* '(bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python|scrapy)' then
    return;
  end if;
  -- The owner's and other admins' own visits would distort small numbers.
  if auth.uid() is not null and exists (
    select 1 from public.user_settings u where u.user_id = auth.uid() and u.is_admin
  ) then return; end if;

  select x.salt into s from public.site_visit_salts x where x.day = d;
  if s is null then
    insert into public.site_visit_salts(day, salt)
      values (d, gen_random_uuid()::text || gen_random_uuid()::text) on conflict (day) do nothing;
    select x.salt into s from public.site_visit_salts x where x.day = d;
    delete from public.site_visit_salts x where x.day < d;
    delete from public.site_visit_seen x where x.day < d;
  end if;
  v := sha256(convert_to(s || '|' || ip || '|' || ua, 'UTF8'));

  insert into public.site_visit_seen(day, visitor, last_seen) values (d, v, t) on conflict do nothing;
  new_visitor := found;
  if not new_visitor then
    select x.last_seen, x.views into prev, n from public.site_visit_seen x where x.day = d and x.visitor = v for update;
    -- One device cannot inflate the numbers without limit.
    if n >= 300 then return; end if;
    update public.site_visit_seen x set last_seen = greatest(x.last_seen, t), views = x.views + 1
      where x.day = d and x.visitor = v;
  end if;

  insert into public.site_visit_days as a (day, visitors, visits, views)
    values (d, new_visitor::int, (new_visitor or t - prev > interval '30 minutes')::int, 1)
    on conflict (day) do update set
      visitors = a.visitors + excluded.visitors, visits = a.visits + excluded.visits, views = a.views + 1;
  insert into public.site_visit_areas as a (day, area, views) values (d, p_area, 1)
    on conflict (day, area) do update set views = a.views + 1;
end $$;
revoke all on function public.record_site_visit(text) from public;
grant execute on function public.record_site_visit(text) to anon, authenticated;

-- Two years of daily totals (12 months plus the 12 before them). Admin only.
create or replace function public.admin_site_visits()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d date := (now() at time zone 'Europe/Stockholm')::date;
begin
  if not exists (select 1 from public.user_settings u where u.user_id = (select auth.uid()) and u.is_admin) then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  return jsonb_build_object(
    'today', d,
    'since', (select min(x.day) from public.site_visit_days x),
    'days', coalesce((select jsonb_agg(jsonb_build_array(x.day, x.visitors, x.visits, x.views) order by x.day)
      from public.site_visit_days x where x.day > d - 735), '[]'::jsonb),
    'areas', coalesce((select jsonb_agg(jsonb_build_array(x.day, x.area, x.views) order by x.day, x.area)
      from public.site_visit_areas x where x.day > d - 370), '[]'::jsonb));
end $$;
revoke all on function public.admin_site_visits() from public, anon;
grant execute on function public.admin_site_visits() to authenticated;
