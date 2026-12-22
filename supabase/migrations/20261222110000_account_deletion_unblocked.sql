-- Account deletion could not finish for some people.
--
-- delete_my_account() ends with `delete from auth.users`, and these foreign keys had no
-- ON DELETE rule, so one Academy notification, class seat or post was enough to refuse it.
-- Rows about the person go with the account. Content they wrote for others (articles,
-- class posts, course plans) stays, without their name on it.
-- No row changes when this runs: it only decides what happens at a future deletion.

begin;

-- About the person: removed with the account.
alter table public.academy_notifications    drop constraint academy_notifications_user_id_fkey,       add constraint academy_notifications_user_id_fkey       foreign key (user_id)    references auth.users(id) on delete cascade;
alter table public.academy_class_members    drop constraint academy_class_members_student_id_fkey,    add constraint academy_class_members_student_id_fkey    foreign key (student_id) references auth.users(id) on delete cascade;
alter table public.academy_class_attendance drop constraint academy_class_attendance_student_id_fkey, add constraint academy_class_attendance_student_id_fkey foreign key (student_id) references auth.users(id) on delete cascade;
alter table public.academy_class_requests   drop constraint academy_class_requests_student_id_fkey,   add constraint academy_class_requests_student_id_fkey   foreign key (student_id) references auth.users(id) on delete cascade;
alter table public.academy_session_requests drop constraint academy_session_requests_student_id_fkey, add constraint academy_session_requests_student_id_fkey foreign key (student_id) references auth.users(id) on delete cascade;
alter table public.academy_makeup_votes     drop constraint academy_makeup_votes_student_id_fkey,     add constraint academy_makeup_votes_student_id_fkey     foreign key (student_id) references auth.users(id) on delete cascade;
alter table public.academy_demo_accounts    drop constraint academy_demo_accounts_student_id_fkey,    add constraint academy_demo_accounts_student_id_fkey    foreign key (student_id) references auth.users(id) on delete cascade;
alter table public.academy_teacher_desk     drop constraint academy_teacher_desk_user_id_fkey,        add constraint academy_teacher_desk_user_id_fkey        foreign key (user_id)    references auth.users(id) on delete cascade;
alter table public.academy_reviews          drop constraint academy_reviews_student_id_fkey,          add constraint academy_reviews_student_id_fkey          foreign key (student_id) references auth.users(id) on delete cascade;
alter table public.academy_review_reports   drop constraint academy_review_reports_user_id_fkey,      add constraint academy_review_reports_user_id_fkey      foreign key (user_id)    references auth.users(id) on delete cascade;
-- A report about a review that is gone has nothing left to describe.
alter table public.academy_review_reports   drop constraint academy_review_reports_review_id_fkey,    add constraint academy_review_reports_review_id_fkey    foreign key (review_id)  references public.academy_reviews(id) on delete cascade;

-- Written for others: kept, without the author.
alter table public.academy_posts       alter column author_id drop not null;
alter table public.academy_class_posts alter column author_id drop not null;
alter table public.academy_posts         drop constraint academy_posts_author_id_fkey,         add constraint academy_posts_author_id_fkey         foreign key (author_id)  references auth.users(id) on delete set null;
alter table public.academy_class_posts   drop constraint academy_class_posts_author_id_fkey,   add constraint academy_class_posts_author_id_fkey   foreign key (author_id)  references auth.users(id) on delete set null;
alter table public.academy_course_plans  drop constraint academy_course_plans_updated_by_fkey, add constraint academy_course_plans_updated_by_fkey foreign key (updated_by) references auth.users(id) on delete set null;
alter table public.academy_notifications drop constraint academy_notifications_actor_id_fkey,  add constraint academy_notifications_actor_id_fkey  foreign key (actor_id)   references auth.users(id) on delete set null;

commit;
