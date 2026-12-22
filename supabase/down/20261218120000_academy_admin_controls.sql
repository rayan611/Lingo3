-- Undo of 20261218120000_academy_admin_controls.sql. Deletes admin-added bank words, sections and saved analyses.
delete from public.practice_items where kind = 'analysis';
alter table public.practice_items drop constraint if exists practice_items_kind_check;
alter table public.practice_items add constraint practice_items_kind_check
  check (kind in ('word', 'tap', 'mistake', 'topic', 'session', 'profile', 'note'));
drop function if exists public.academy_admin_delete_words(uuid[]);
drop function if exists public.academy_admin_import_words(text, jsonb);
drop table if exists public.practice_bank_words;
drop function if exists public.academy_save_article(uuid, uuid, text, text, text, text, text[], text, text);
drop function if exists public.academy_admin_delete_section(uuid);
drop function if exists public.academy_admin_save_section(uuid, uuid, text, jsonb, jsonb, integer, text);
update public.academy_posts set category = 'grammar' where category not in ('grammar', 'vocabulary', 'conversation', 'exam');
alter table public.academy_posts drop constraint if exists academy_posts_category_check;
alter table public.academy_posts add constraint academy_posts_category_check check (category in ('grammar', 'vocabulary', 'conversation', 'exam'));
alter table public.academy_posts drop column if exists section_id;
drop table if exists public.academy_post_sections;
drop function if exists public.academy_admin_add_admin(text);
drop function if exists public.academy_admin_update_user(uuid, text, text, date);
drop function if exists public.practice_ai_plan();
drop trigger if exists guard_ai_tier on public.user_settings;
drop function if exists public.guard_ai_tier();
alter table public.user_settings drop column if exists ai_tier_until;
alter table public.user_settings drop column if exists ai_tier;
drop function if exists public.academy_admin_save_settings(jsonb, jsonb, jsonb);
drop table if exists public.academy_site_settings;
-- academy_admin_users: the previous body (without ai_tier / last_practice / 'premium' filter) is in the live
-- definition recorded in docs/DEVELOPMENT_HANDOFF.md; the extra fields are harmless to older clients.
