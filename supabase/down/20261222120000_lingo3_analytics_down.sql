-- Undo of the visit analytics migration. Drops the counters (the history is lost) and puts the original hub_call back.
begin;
do $$ begin
  if to_regprocedure('public.hub_call_base(text,text,jsonb)') is not null then
    drop function public.hub_call(text, text, jsonb);
    alter function public.hub_call_base(text, text, jsonb) rename to hub_call;
    grant execute on function public.hub_call(text, text, jsonb) to anon, authenticated;
  end if;
end $$;
drop function if exists public.analytics_report(text);
drop function if exists public.analytics_top(text, date, int);
drop function if exists public.track_time(text, int);
drop function if exists public.track_view(text, text, text);
drop function if exists public.analytics_day();
drop table if exists public.analytics_salt, public.analytics_seen, public.analytics_dim, public.analytics_daily;
commit;
