-- Undo 20261222100000_site_visits.sql. This deletes the collected visitor numbers.
drop function if exists public.admin_site_visits();
drop function if exists public.record_site_visit(text);
drop table if exists public.site_visit_seen;
drop table if exists public.site_visit_salts;
drop table if exists public.site_visit_areas;
drop table if exists public.site_visit_days;
