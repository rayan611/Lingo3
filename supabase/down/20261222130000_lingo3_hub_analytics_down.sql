begin;
do $$ begin
  if to_regprocedure('public.hub_call_base(text,text,jsonb)') is not null then
    drop function public.hub_call(text, text, jsonb);
    alter function public.hub_call_base(text, text, jsonb) rename to hub_call;
    grant execute on function public.hub_call(text, text, jsonb) to anon, authenticated;
  end if;
end $$;
drop function if exists public.analytics_report(text);
commit;
