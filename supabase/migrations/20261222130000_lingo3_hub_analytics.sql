-- Control center: `analytics` op over the visitor numbers Admin Studio already keeps (site_visit_days / site_visit_areas,
-- migration 20261222100000). Nothing new is counted; this only lets hub_call answer the control center's Visits screen
-- (docs: control-center-app docs/ANALYTICS.md) for 1d, 7d, 30d, 60d, 90d, 180d, 1y, 2y, 3y, 5y. The areas (home, app, academy,
-- articles) are reported as "pages"; countries, languages, referrers and devices are not collected by this site: empty lists.
-- hub_call is wrapped: the existing function becomes hub_call_base and every other op passes through unchanged.
-- Undo: supabase/down/20261222130000_lingo3_hub_analytics_down.sql
begin;

create or replace function public.analytics_report(p_period text default '30d')
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare
  days int; unit text; since date; v int; vi int; ser jsonb; pg jsonb;
begin
  select x.d, x.u into days, unit from (values ('1d', 1, 'day'), ('7d', 7, 'day'), ('30d', 30, 'day'), ('60d', 60, 'day'), ('90d', 91, 'week'),
    ('180d', 182, 'week'), ('1y', 365, 'month'), ('2y', 730, 'month'), ('3y', 1095, 'month'), ('5y', 1826, 'month')) x(k, d, u) where x.k = p_period;
  if days is null then return jsonb_build_object('ok', false, 'error', 'bad period'); end if;
  since := (now() at time zone 'Europe/Stockholm')::date - days;
  select coalesce(sum(views), 0)::int, coalesce(sum(visitors), 0)::int into v, vi from public.site_visit_days where day > since;
  select coalesce(jsonb_agg(jsonb_build_object('t', to_char(t, 'YYYY-MM-DD'), 'views', vw, 'visitors', vs, 'minutes', 0) order by t), '[]'::jsonb) into ser
    from (select date_trunc(unit, day)::date t, sum(views)::int vw, sum(visitors)::int vs from public.site_visit_days where day > since group by 1) q;
  select coalesce(jsonb_agg(jsonb_build_object('key', '/' || area, 'views', w, 'visitors', 0, 'minutes', 0) order by w desc), '[]'::jsonb) into pg
    from (select area, sum(views)::int w from public.site_visit_areas where day > since group by area) q;
  return jsonb_build_object('period', p_period, 'days', days, 'bucket', unit,
    'totals', jsonb_build_object('views', v, 'visitors', vi, 'views_per_visitor', case when vi > 0 then round(v::numeric / vi, 2) else 0 end,
      'avg_minutes_per_visitor', 0, 'total_minutes', 0),
    'series', ser, 'pages', pg, 'countries', '[]'::jsonb, 'langs', '[]'::jsonb, 'refs', '[]'::jsonb, 'devices', '[]'::jsonb,
    'note', 'visitors = anonymous visitor of the day (no cookies); weeks, months and years add up the days. Areas are shown as pages; time on page, countries, languages, referrers and devices are not collected on this site.');
end $$;
revoke execute on function public.analytics_report(text) from public, anon, authenticated;

do $$ begin
  if to_regprocedure('public.hub_call_base(text,text,jsonb)') is null then
    alter function public.hub_call(text, text, jsonb) rename to hub_call_base;
  end if;
end $$;
create or replace function public.hub_call(p_token text, p_op text, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $$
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
