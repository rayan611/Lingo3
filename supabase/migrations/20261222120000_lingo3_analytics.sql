-- Visit analytics for the control center: cookieless, first-party, no server time.
--
-- The page calls public.track_view() / public.track_time() straight from the browser (RPC, publishable key), so a
-- visit costs no Vercel function time (the Hobby team's shared "Fluid Active CPU" has run out before).
-- What is kept: counters per day (views, unique visitors, active seconds) and per page / language / country /
-- referrer host / device class. Never kept: IP, user agent, cookies, anything that identifies a person.
--   * "visitor" = one device per day: sha256(daily-rotating random salt | day | IP | user agent), 16 hex chars, used only
--     to count "first time today"; those rows (analytics_seen) are deleted after 2 days. It cannot be linked across
--     days, so a week/month/year adds up days (a person visiting on 3 days counts 3 times).
--   * bots are ignored; one device is counted at most 400 views a day (a script cannot inflate the numbers freely).
--   * Do-Not-Track / Global Privacy Control are honoured in the browser snippet.
-- The control center asks hub_call('analytics', {period}); same answer shape as Sweden360 (control-center-app docs/ANALYTICS.md).
--
-- hub_call is wrapped, not rewritten: the existing function becomes hub_call_base and the new hub_call answers 'analytics'
-- itself and passes every other op through. A later migration that changes hub_call must change hub_call_base instead.
--
-- Undo: see the *_down file next to this one.
begin;

create table if not exists public.analytics_daily (
  day date primary key, views int not null default 0, visitors int not null default 0, secs bigint not null default 0);
create table if not exists public.analytics_dim (
  day date not null, kind text not null, key text not null,
  views int not null default 0, visitors int not null default 0, secs bigint not null default 0,
  primary key (day, kind, key));
create table if not exists public.analytics_seen (
  day date not null, h text not null, scope text not null, n int not null default 1, primary key (day, h, scope));
create table if not exists public.analytics_salt (
  id int primary key default 1 check (id = 1), salt text not null default gen_random_uuid()::text);
insert into public.analytics_salt (id) values (1) on conflict do nothing;

-- Nobody reads these tables directly; only the definer functions below do.
alter table public.analytics_daily enable row level security;
alter table public.analytics_dim   enable row level security;
alter table public.analytics_seen  enable row level security;
alter table public.analytics_salt  enable row level security;
revoke all on public.analytics_daily, public.analytics_dim, public.analytics_seen, public.analytics_salt from public, anon, authenticated;

create or replace function public.analytics_day() returns date language sql stable as
$$ select (now() at time zone 'Europe/Stockholm')::date $$;

-- One page view. page: "/", "/about", "/grow/routines" (at most 3 safe segments). ref: external host only, or "".
create or replace function public.track_view(p_page text, p_lang text default null, p_ref text default null)
returns void language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare
  hdr jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  ua text := coalesce(hdr->>'user-agent', '');
  ip text := trim(split_part(coalesce(hdr->>'x-forwarded-for', hdr->>'cf-connecting-ip', ''), ',', 1));
  country text := upper(coalesce(nullif(hdr->>'cf-ipcountry', ''), '?'));
  d date := public.analytics_day();
  vh text; dev text; pg text; lg text; rf text; hits int; fresh int; k text; v text;
begin
  if ua = '' or ua ~* 'bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|curl|wget|python|node-fetch|axios|monitor|uptime|phantom|selenium|playwright|puppeteer' then return; end if;
  pg := coalesce(nullif(left(coalesce(p_page, ''), 120), ''), '/');
  if pg !~ '^(/[a-z0-9_-]{1,40}){0,3}$' and pg <> '/' then return; end if;
  if split_part(pg, '/', 2) in ('admin', 'owner', 'login', 'signup', 'settings', 'auth', 'me', 'reset', 'recover') then return; end if;
  if country !~ '^[A-Z?]{1,2}$' then country := '?'; end if;
  lg := case when coalesce(p_lang, '') ~ '^[a-z]{2}$' then p_lang else '?' end;
  rf := case when coalesce(p_ref, '') ~ '^[a-z0-9.-]{3,80}$' then p_ref else '' end;
  dev := case when ua ~* 'ipad|tablet|kindle|silk|playbook' then 'tablet'
              when ua ~* 'mobi|iphone|ipod|android.+mobile|windows phone' then 'mobile' else 'desktop' end;
  vh := left(encode(sha256(convert_to((select salt from public.analytics_salt where id = 1) || '|' || d::text || '|' || ip || '|' || ua, 'UTF8')), 'hex'), 16);

  insert into public.analytics_seen (day, h, scope) values (d, vh, 'cap:')
    on conflict (day, h, scope) do update set n = public.analytics_seen.n + 1 returning n into hits;
  if hits > 400 then return; end if;

  for k, v in select * from (values ('page', pg), ('lang', lg), ('country', country), ('ref', rf), ('device', dev)) t(k, v) loop
    insert into public.analytics_seen (day, h, scope) values (d, vh, k || ':' || v) on conflict do nothing;
    get diagnostics fresh = row_count;
    insert into public.analytics_dim (day, kind, key, views, visitors) values (d, k, v, 1, fresh)
      on conflict (day, kind, key) do update set views = public.analytics_dim.views + 1, visitors = public.analytics_dim.visitors + fresh;
  end loop;
  insert into public.analytics_seen (day, h, scope) values (d, vh, 'site:') on conflict do nothing;
  get diagnostics fresh = row_count;
  insert into public.analytics_daily (day, views, visitors) values (d, 1, fresh)
    on conflict (day) do update set views = public.analytics_daily.views + 1, visitors = public.analytics_daily.visitors + fresh;

  -- Housekeeping without a cron job: now and then drop yesterday's dedupe rows and very old page rows.
  if random() < 0.005 then
    delete from public.analytics_seen where day < d - 1;
    delete from public.analytics_dim where kind = 'page' and day < d - 800;
  end if;
end $$;

-- Active seconds on a page, sent when the visitor leaves. Capped so a forgotten tab cannot distort the average.
create or replace function public.track_time(p_page text, p_secs int)
returns void language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare d date := public.analytics_day(); s int := greatest(0, least(coalesce(p_secs, 0), 1800)); pg text := coalesce(nullif(left(coalesce(p_page, ''), 120), ''), '/');
begin
  if s = 0 or (pg !~ '^(/[a-z0-9_-]{1,40}){0,3}$' and pg <> '/') then return; end if;
  update public.analytics_dim set secs = secs + s where kind = 'page' and key = pg and day = d;
  if found then
    update public.analytics_daily set secs = secs + s where day = d;
  end if;
end $$;

create or replace function public.analytics_top(p_kind text, p_since date, p_n int)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', key, 'views', v, 'visitors', vi, 'minutes', round(s / 60.0)) order by v desc), '[]'::jsonb)
  from (select key, sum(views)::int v, sum(visitors)::int vi, sum(secs) s from public.analytics_dim
        where kind = p_kind and day > p_since group by key order by sum(views) desc limit p_n) x
$$;

-- Same shape as Sweden360's report(): period 1d | 7d | 30d | 60d | 90d | 180d | 1y | 2y | 3y | 5y.
create or replace function public.analytics_report(p_period text default '30d')
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare
  days int; unit text; since date; v int; vi int; s bigint; ser jsonb;
begin
  select x.d, x.u into days, unit from (values ('1d', 1, 'day'), ('7d', 7, 'day'), ('30d', 30, 'day'), ('60d', 60, 'day'), ('90d', 91, 'week'),
    ('180d', 182, 'week'), ('1y', 365, 'month'), ('2y', 730, 'month'), ('3y', 1095, 'month'), ('5y', 1826, 'month')) x(k, d, u) where x.k = p_period;
  if days is null then return jsonb_build_object('ok', false, 'error', 'bad period'); end if;
  since := public.analytics_day() - days;
  select coalesce(sum(views), 0)::int, coalesce(sum(visitors), 0)::int, coalesce(sum(secs), 0) into v, vi, s from public.analytics_daily where day > since;
  select coalesce(jsonb_agg(jsonb_build_object('t', to_char(t, 'YYYY-MM-DD'), 'views', vw, 'visitors', vs, 'minutes', round(sc / 60.0)) order by t), '[]'::jsonb) into ser
  from (select date_trunc(unit, day)::date t, sum(views)::int vw, sum(visitors)::int vs, sum(secs) sc from public.analytics_daily where day > since group by 1) q;
  return jsonb_build_object('period', p_period, 'days', days, 'bucket', unit,
    'totals', jsonb_build_object('views', v, 'visitors', vi, 'views_per_visitor', case when vi > 0 then round(v::numeric / vi, 2) else 0 end,
      'avg_minutes_per_visitor', case when vi > 0 then round(s / vi / 60.0, 2) else 0 end, 'total_minutes', round(s / 60.0)),
    'series', ser,
    'pages', public.analytics_top('page', since, 20), 'countries', public.analytics_top('country', since, 15),
    'langs', public.analytics_top('lang', since, 16), 'refs', public.analytics_top('ref', since, 15), 'devices', public.analytics_top('device', since, 5),
    'note', 'visitors = unique devices per day (daily-rotating hash, no cookies); weeks, months and years add up the days.');
end $$;

revoke execute on function public.analytics_day(), public.analytics_top(text, date, int), public.analytics_report(text) from public, anon, authenticated;
revoke execute on function public.track_view(text, text, text), public.track_time(text, int) from public;
grant execute on function public.track_view(text, text, text), public.track_time(text, int) to anon, authenticated;

-- hub_call: keep the existing function as hub_call_base, answer 'analytics' here, pass everything else through.
do $$ begin
  if to_regprocedure('public.hub_call_base(text,text,jsonb)') is null then
    alter function public.hub_call(text, text, jsonb) rename to hub_call_base;
  end if;
end $$;
create or replace function public.hub_call(p_token text, p_op text, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare ok boolean;
begin
  if p_op = 'analytics' then
    select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') = token_hash into ok from public.hub_access where id = 1;
    if not coalesce(ok, false) then raise exception 'forbidden' using errcode = '42501'; end if;
    return public.analytics_report(coalesce(nullif(p_args->>'period', ''), '30d'));
  end if;
  return public.hub_call_base(p_token, p_op, p_args);
end $$;
revoke execute on function public.hub_call_base(text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.hub_call(text, text, jsonb) from public;
grant execute on function public.hub_call(text, text, jsonb) to anon, authenticated;

commit;
