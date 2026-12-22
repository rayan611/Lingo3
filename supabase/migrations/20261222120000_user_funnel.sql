-- User funnel for Admin Studio: how many accounts reach each step from signing up to coming back.
--
-- Counts only: no name, e-mail, id or word leaves the database. Admins are left out, because the owner's own use
-- would hide what happens to everyone else. Reads existing tables; adds one admin-only function and no table.
--
--   signed_up   accounts created in the period
--   started     of those, has added a word or practised
--   practised   graded a word in the App or finished something in Academy's daily practice
--   second_day  practised on at least two different days
--   week_later  practised again seven days or more after the first time
--
-- Deleted words count as started: the question is whether the person ever got that far.

create or replace function public.admin_user_funnel()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not exists (select 1 from public.user_settings u where u.user_id = (select auth.uid()) and u.is_admin) then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  return (
    with activity as (
      select r.user_id, (r.reviewed_at at time zone 'Europe/Stockholm')::date as day from public.review_log r
      union
      select p.user_id, p.id::date from public.practice_items p
        where p.kind = 'session' and p.id ~ '^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$'
          and case when p.payload->>'done' ~ '^\d{1,6}$' then (p.payload->>'done')::int > 0 else false end
    ), per_user as (
      select a.user_id, count(*) as days, min(a.day) as first_day, max(a.day) as last_day
      from activity a group by a.user_id
    ), people as (
      select u.created_at,
             x.user_id is not null as practised,
             x.user_id is not null or exists (select 1 from public.concepts c where c.user_id = u.id) as started,
             coalesce(x.days, 0) >= 2 as second_day,
             coalesce(x.last_day - x.first_day, 0) >= 7 as week_later
      from auth.users u left join per_user x on x.user_id = u.id
      where not exists (select 1 from public.user_settings s where s.user_id = u.id and s.is_admin)
    )
    select jsonb_object_agg(p.name, s.counts)
    from (values ('d30', now() - interval '30 days'), ('d90', now() - interval '90 days'), ('all', '-infinity'::timestamptz))
           as p(name, since)
    cross join lateral (
      select jsonb_build_object(
        'signed_up', count(*),
        'started', count(*) filter (where q.started),
        'practised', count(*) filter (where q.practised),
        'second_day', count(*) filter (where q.second_day),
        'week_later', count(*) filter (where q.week_later)) as counts
      from people q where q.created_at >= p.since
    ) s
  );
end $$;
revoke all on function public.admin_user_funnel() from public, anon;
grant execute on function public.admin_user_funnel() to authenticated;
