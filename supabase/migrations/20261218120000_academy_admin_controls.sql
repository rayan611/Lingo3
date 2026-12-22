-- Academy admin controls (v0.8.8). Additive: new tables, new columns with defaults, new functions.
-- 1. academy_site_settings: which Academy sections are on, practice options, premium AI options.
-- 2. user_settings.ai_tier / ai_tier_until: premium AI, set only by an admin (guarded like is_admin).
-- 3. Admin user editing: name, AI plan, add admin by e-mail.
-- 4. Article sections with one level of sub-sections; posts get section_id.
-- 5. practice_bank_words: words an admin adds to the practice word bank (text / JSON / JS import).
-- 6. practice_items.kind 'analysis' for saved premium AI analyses.

-- 1 ---------------------------------------------------------------------------
create table public.academy_site_settings (
 id boolean primary key default true check (id),
 sections jsonb not null default '{}' check (jsonb_typeof(sections) = 'object'),
 practice jsonb not null default '{}' check (jsonb_typeof(practice) = 'object'),
 ai jsonb not null default '{}' check (jsonb_typeof(ai) = 'object'),
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null
);
insert into public.academy_site_settings(id) values (true);
alter table public.academy_site_settings enable row level security;
revoke all on public.academy_site_settings from public, anon, authenticated;
grant select on public.academy_site_settings to anon, authenticated;
create policy "Anyone reads Academy settings" on public.academy_site_settings for select using (true);

create function public.academy_admin_save_settings(p_sections jsonb, p_practice jsonb, p_ai jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Admin permission required' using errcode = '42501'; end if;
 if jsonb_typeof(coalesce(p_sections, '{}')) <> 'object' or jsonb_typeof(coalesce(p_practice, '{}')) <> 'object'
    or jsonb_typeof(coalesce(p_ai, '{}')) <> 'object' then raise exception 'Settings must be objects'; end if;
 if length(coalesce(p_sections, '{}')::text) + length(coalesce(p_practice, '{}')::text) + length(coalesce(p_ai, '{}')::text) > 20000
 then raise exception 'Settings too large'; end if;
 update public.academy_site_settings
 set sections = coalesce(p_sections, sections), practice = coalesce(p_practice, practice), ai = coalesce(p_ai, ai),
     updated_at = now(), updated_by = auth.uid()
 where id;
 insert into public.academy_admin_audit(actor_id, target_id, action, details)
 values (auth.uid(), auth.uid(), 'site_settings', jsonb_build_object('sections', p_sections, 'practice', p_practice, 'ai', p_ai));
end;$$;
revoke all on function public.academy_admin_save_settings(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.academy_admin_save_settings(jsonb, jsonb, jsonb) to authenticated;

-- 2 ---------------------------------------------------------------------------
alter table public.user_settings add column if not exists ai_tier text not null default 'free'
 check (ai_tier in ('free', 'premium'));
alter table public.user_settings add column if not exists ai_tier_until date;

create function public.guard_ai_tier() returns trigger language plpgsql set search_path = 'pg_catalog' as $$
begin
 if current_user not in ('authenticated', 'anon') then return new; end if;
 if tg_op = 'INSERT' then
  new.ai_tier := 'free';
  new.ai_tier_until := null;
  return new;
 end if;
 if new.ai_tier is distinct from old.ai_tier or new.ai_tier_until is distinct from old.ai_tier_until then
  raise exception 'ai_tier cannot be changed from the app' using errcode = '42501';
 end if;
 return new;
end;$$;
create trigger guard_ai_tier before insert or update on public.user_settings
 for each row execute function public.guard_ai_tier();

-- The caller's AI plan, read by /api/practice with the caller's own token. Admins count as premium.
create function public.practice_ai_plan() returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'tier', case when coalesce(s.is_admin, false)
               or (s.ai_tier = 'premium' and (s.ai_tier_until is null or s.ai_tier_until >= current_date))
          then 'premium' else 'free' end,
  'until', s.ai_tier_until,
  'ai', coalesce((select x.ai from public.academy_site_settings x where x.id), '{}'::jsonb))
 from (select auth.uid() as uid) a
 left join public.user_settings s on s.user_id = a.uid
 where a.uid is not null;
$$;
revoke all on function public.practice_ai_plan() from public, anon;
grant execute on function public.practice_ai_plan() to authenticated;

-- 3 ---------------------------------------------------------------------------
create or replace function public.academy_admin_users(p_query text default '', p_role text default '', p_page integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Admin permission required' using errcode = '42501'; end if;
 if p_role not in ('', 'admin', 'teacher', 'student', 'premium') or p_page < 0 then raise exception 'Invalid filter'; end if;
 with users as (
 select u.id as user_id, coalesce(s.display_name, '') as display_name, u.email,
 coalesce(u.phone, '') as phone,
 coalesce(u.raw_user_meta_data->>'user_name', u.raw_user_meta_data->>'preferred_username', u.raw_user_meta_data->>'username', '') as username,
 u.last_sign_in_at, coalesce(s.is_admin, false) as is_admin, t.id as teacher_id, t.status as teacher_status, u.created_at,
 coalesce(s.ai_tier, 'free') as ai_tier, s.ai_tier_until,
 (select max(p.updated_at) from public.practice_items p where p.user_id = u.id and p.kind = 'session') as last_practice
 from auth.users u left join public.user_settings s on s.user_id = u.id
 left join public.academy_teachers t on t.user_id = u.id
 where (p_query = '' or position(lower(p_query) in lower(coalesce(s.display_name, '') || ' ' || coalesce(u.email, '') || ' ' || coalesce(u.phone, '') || ' ' || coalesce(u.raw_user_meta_data->>'user_name', '') || ' ' || coalesce(u.raw_user_meta_data->>'preferred_username', '') || ' ' || coalesce(u.raw_user_meta_data->>'username', '') || ' ' || u.id::text)) > 0)
 and (p_role = '' or (p_role = 'admin' and s.is_admin) or (p_role = 'teacher' and t.status = 'active')
 or (p_role = 'premium' and s.ai_tier = 'premium')
 or (p_role = 'student' and exists(select 1 from public.academy_enrollments e where e.student_id = u.id and e.status = 'active')))
 ), page as (select * from users order by created_at desc, user_id limit 25 offset p_page * 25)
 select jsonb_build_object('total', (select count(*) from users), 'users', coalesce((select jsonb_agg(to_jsonb(page)) from page), '[]')) into result;
 return result;
end;$$;

create function public.academy_admin_update_user(p_user_id uuid, p_display_name text, p_ai_tier text, p_ai_until date)
returns void language plpgsql security definer set search_path = '' as $$
declare before jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Admin permission required' using errcode = '42501'; end if;
 if not exists(select 1 from auth.users where id = p_user_id) then raise exception 'Invalid user'; end if;
 if p_ai_tier not in ('free', 'premium') then raise exception 'Invalid AI plan'; end if;
 if length(coalesce(p_display_name, '')) > 80 then raise exception 'Name too long'; end if;
 select jsonb_build_object('display_name', display_name, 'ai_tier', ai_tier, 'ai_tier_until', ai_tier_until) into before
 from public.user_settings where user_id = p_user_id;
 insert into public.user_settings(user_id, display_name, ai_tier, ai_tier_until)
 values (p_user_id, nullif(trim(coalesce(p_display_name, '')), ''), p_ai_tier, case when p_ai_tier = 'premium' then p_ai_until end)
 on conflict (user_id) do update set display_name = excluded.display_name, ai_tier = excluded.ai_tier,
  ai_tier_until = excluded.ai_tier_until, updated_at = now();
 insert into public.academy_admin_audit(actor_id, target_id, action, details)
 values (auth.uid(), p_user_id, 'user_updated', jsonb_build_object('before', before, 'display_name', p_display_name, 'ai_tier', p_ai_tier, 'ai_tier_until', p_ai_until));
end;$$;
revoke all on function public.academy_admin_update_user(uuid, text, text, date) from public, anon;
grant execute on function public.academy_admin_update_user(uuid, text, text, date) to authenticated;

-- Grants admin to the account with this e-mail. The person must have signed up first.
create function public.academy_admin_add_admin(p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Admin permission required' using errcode = '42501'; end if;
 select id into target from auth.users where lower(email) = lower(trim(coalesce(p_email, ''))) limit 1;
 if target is null then raise exception 'No account with this e-mail. Ask the person to sign up first.'; end if;
 perform public.academy_admin_set_admin(target, true);
 return target;
end;$$;
revoke all on function public.academy_admin_add_admin(text) from public, anon;
grant execute on function public.academy_admin_add_admin(text) to authenticated;

-- 4 ---------------------------------------------------------------------------
create table public.academy_post_sections (
 id uuid primary key default gen_random_uuid(),
 parent_id uuid references public.academy_post_sections(id) on delete restrict,
 slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,47}$'),
 name_i18n jsonb not null default '{}' check (jsonb_typeof(name_i18n) = 'object'),
 description_i18n jsonb not null default '{}' check (jsonb_typeof(description_i18n) = 'object'),
 sort_order integer not null default 0,
 status text not null default 'active' check (status in ('active', 'hidden')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index academy_post_sections_slug on public.academy_post_sections
 (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);
create index academy_post_sections_parent on public.academy_post_sections(parent_id);
alter table public.academy_post_sections enable row level security;
revoke all on public.academy_post_sections from public, anon, authenticated;
grant select on public.academy_post_sections to anon, authenticated;
create policy "Active sections or admin" on public.academy_post_sections for select using (status = 'active' or public.is_admin());

insert into public.academy_post_sections(slug, name_i18n, sort_order) values
 ('grammar', '{"en":"Grammar","fa":"گرامر","sv":"Grammatik","de":"Grammatik"}', 10),
 ('vocabulary', '{"en":"Vocabulary","fa":"لغات","sv":"Ordförråd","de":"Wortschatz"}', 20),
 ('conversation', '{"en":"Conversation","fa":"مکالمه","sv":"Samtal","de":"Konversation"}', 30),
 ('exam', '{"en":"Exam","fa":"آزمون","sv":"Prov","de":"Prüfung"}', 40);

alter table public.academy_posts add column if not exists section_id uuid references public.academy_post_sections(id) on delete set null;
create index if not exists academy_posts_section on public.academy_posts(section_id);
update public.academy_posts p set section_id = s.id from public.academy_post_sections s
 where s.parent_id is null and s.slug = p.category and p.section_id is null;
alter table public.academy_posts drop constraint if exists academy_posts_category_check;
alter table public.academy_posts add constraint academy_posts_category_check check (category ~ '^[a-z0-9][a-z0-9-]{0,47}$');

create function public.academy_admin_save_section(p_id uuid, p_parent uuid, p_slug text, p_name jsonb, p_description jsonb, p_sort integer, p_status text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare sid uuid := p_id;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Admin permission required' using errcode = '42501'; end if;
 if p_parent is not null then
  if not exists(select 1 from public.academy_post_sections where id = p_parent and parent_id is null) then
   raise exception 'A sub-section must sit under a main section'; end if;
  if p_parent = p_id then raise exception 'A section cannot be its own parent'; end if;
  if p_id is not null and exists(select 1 from public.academy_post_sections where parent_id = p_id) then
   raise exception 'A section with sub-sections cannot become a sub-section'; end if;
 end if;
 if jsonb_typeof(coalesce(p_name, '{}')) <> 'object' or length(coalesce(p_name, '{}')::text) > 2000
    or jsonb_typeof(coalesce(p_description, '{}')) <> 'object' or length(coalesce(p_description, '{}')::text) > 4000
 then raise exception 'Invalid name or description'; end if;
 if sid is null then
  insert into public.academy_post_sections(parent_id, slug, name_i18n, description_i18n, sort_order, status)
  values (p_parent, lower(trim(p_slug)), coalesce(p_name, '{}'), coalesce(p_description, '{}'), coalesce(p_sort, 0), coalesce(p_status, 'active'))
  returning id into sid;
 else
  update public.academy_post_sections set parent_id = p_parent, slug = lower(trim(p_slug)), name_i18n = coalesce(p_name, '{}'),
   description_i18n = coalesce(p_description, '{}'), sort_order = coalesce(p_sort, 0), status = coalesce(p_status, 'active'), updated_at = now()
  where id = sid;
  if not found then raise exception 'Section not found'; end if;
 end if;
 insert into public.academy_admin_audit(actor_id, target_id, action, details)
 values (auth.uid(), auth.uid(), 'post_section_saved', jsonb_build_object('id', sid, 'slug', p_slug, 'parent', p_parent, 'status', p_status));
 return sid;
end;$$;
revoke all on function public.academy_admin_save_section(uuid, uuid, text, jsonb, jsonb, integer, text) from public, anon;
grant execute on function public.academy_admin_save_section(uuid, uuid, text, jsonb, jsonb, integer, text) to authenticated;

create function public.academy_admin_delete_section(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Admin permission required' using errcode = '42501'; end if;
 if exists(select 1 from public.academy_post_sections where parent_id = p_id) then raise exception 'Delete or move its sub-sections first'; end if;
 if exists(select 1 from public.academy_posts where section_id = p_id) then raise exception 'Move its articles to another section first'; end if;
 delete from public.academy_post_sections where id = p_id;
 insert into public.academy_admin_audit(actor_id, target_id, action, details)
 values (auth.uid(), auth.uid(), 'post_section_deleted', jsonb_build_object('id', p_id));
end;$$;
revoke all on function public.academy_admin_delete_section(uuid) from public, anon;
grant execute on function public.academy_admin_delete_section(uuid) to authenticated;

-- Saves an article into a section or sub-section. category keeps the main section's slug for older readers.
create function public.academy_save_article(p_id uuid, p_section uuid, p_locale text, p_title text, p_body text, p_video_url text,
 p_keywords text[], p_description text, p_status text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare root text; pid uuid;
begin
 select coalesce(parent.slug, s.slug) into root from public.academy_post_sections s
 left join public.academy_post_sections parent on parent.id = s.parent_id where s.id = p_section;
 if root is null then raise exception 'Choose a section'; end if;
 pid := public.academy_save_post(p_id, p_locale, root, p_title, p_body, p_video_url, p_keywords, p_description, p_status);
 update public.academy_posts set section_id = p_section where id = pid;
 return pid;
end;$$;
revoke all on function public.academy_save_article(uuid, uuid, text, text, text, text, text[], text, text) from public, anon;
grant execute on function public.academy_save_article(uuid, uuid, text, text, text, text, text[], text, text) to authenticated;

-- 5 ---------------------------------------------------------------------------
create table public.practice_bank_words (
 id uuid primary key default gen_random_uuid(),
 lang text not null default 'sv' check (lang in ('sv', 'en', 'de')),
 word text not null check (length(trim(word)) between 1 and 80),
 en text not null default '' check (length(en) <= 160),
 fa text not null default '' check (length(fa) <= 160),
 level text not null check (level in ('A1', 'A2', 'B1', 'B2', 'C1')),
 pos text not null default '' check (length(pos) <= 20),
 forms text[] not null default '{}' check (cardinality(forms) <= 12),
 example text not null default '' check (length(example) <= 300),
 topic text not null default '' check (length(topic) <= 40),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index practice_bank_words_key on public.practice_bank_words(lang, lower(word));
alter table public.practice_bank_words enable row level security;
revoke all on public.practice_bank_words from public, anon, authenticated;
grant select on public.practice_bank_words to authenticated;
create policy "Signed-in users read the bank" on public.practice_bank_words for select to authenticated using (true);

-- p_rows: [{word, en?, fa?, level, pos?, forms?, example?, topic?}], at most 5000. Existing words (same lang, same
-- headword ignoring case) are updated.
create function public.academy_admin_import_words(p_lang text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; added int := 0; changed int := 0; skipped int := 0; w text; lv text; ins boolean;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Admin permission required' using errcode = '42501'; end if;
 if p_lang not in ('sv', 'en', 'de') then raise exception 'Invalid language'; end if;
 if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then raise exception 'Send an array of at most 5000 words'; end if;
 for r in select * from jsonb_array_elements(p_rows) loop
  w := trim(coalesce(r->>'word', ''));
  lv := upper(trim(coalesce(r->>'level', '')));
  if jsonb_typeof(r) <> 'object' or w = '' or length(w) > 80 or lv not in ('A1', 'A2', 'B1', 'B2', 'C1') then
   skipped := skipped + 1; continue;
  end if;
  insert into public.practice_bank_words as b(lang, word, en, fa, level, pos, forms, example, topic, created_by)
  values (p_lang, w, left(coalesce(r->>'en', ''), 160), left(coalesce(r->>'fa', ''), 160), lv, left(coalesce(r->>'pos', ''), 20),
   coalesce((select array_agg(left(x, 80)) from (select jsonb_array_elements_text(case when jsonb_typeof(r->'forms') = 'array' then r->'forms' else '[]' end) x limit 12) f), '{}'),
   left(coalesce(r->>'example', ''), 300), left(coalesce(r->>'topic', ''), 40), auth.uid())
  on conflict (lang, lower(word)) do update set en = excluded.en, fa = excluded.fa, level = excluded.level, pos = excluded.pos,
   forms = excluded.forms, example = excluded.example, topic = excluded.topic, updated_at = now()
  returning (xmax = 0) into ins;
  if ins then added := added + 1; else changed := changed + 1; end if;
 end loop;
 insert into public.academy_admin_audit(actor_id, target_id, action, details)
 values (auth.uid(), auth.uid(), 'bank_import', jsonb_build_object('lang', p_lang, 'added', added, 'updated', changed, 'skipped', skipped));
 return jsonb_build_object('added', added, 'updated', changed, 'skipped', skipped);
end;$$;
revoke all on function public.academy_admin_import_words(text, jsonb) from public, anon;
grant execute on function public.academy_admin_import_words(text, jsonb) to authenticated;

create function public.academy_admin_delete_words(p_ids uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Admin permission required' using errcode = '42501'; end if;
 delete from public.practice_bank_words where id = any(p_ids);
 get diagnostics n = row_count;
 insert into public.academy_admin_audit(actor_id, target_id, action, details)
 values (auth.uid(), auth.uid(), 'bank_delete', jsonb_build_object('count', n));
 return n;
end;$$;
revoke all on function public.academy_admin_delete_words(uuid[]) from public, anon;
grant execute on function public.academy_admin_delete_words(uuid[]) to authenticated;

-- 6 ---------------------------------------------------------------------------
alter table public.practice_items drop constraint if exists practice_items_kind_check;
alter table public.practice_items add constraint practice_items_kind_check
  check (kind in ('word', 'tap', 'mistake', 'topic', 'session', 'profile', 'note', 'analysis'));
