-- Removes everything seed.sql added, and nothing else. Real accounts stay;
-- they just lose their place in the sample cohorts and teams.
--
-- Run it in the Supabase SQL editor (or psql) before going live.

begin;

create or replace function pg_temp.sid(k text) returns uuid
language sql immutable as $$ select md5('propel-sample:' || k)::uuid $$;

create temporary table sample_people on commit drop as
  select id from auth.users where raw_app_meta_data ->> 'propel_sample' = 'true';

create temporary table sample_cohorts on commit drop as
  select pg_temp.sid('cohort:' || c) as id
  from unnest(array['autumn-2025', 'spring-2026', 'autumn-2026', 'spring-2027']) as c;

-- Certificates point at projects and people without cascading, so they go first.
delete from public.certificates
where student_id in (select id from sample_people)
   or project_id in (
     select p.id from public.projects p
     join public.teams t on t.id = p.team_id
     where t.cohort_id in (select id from sample_cohorts)
   );

-- Takes the teams, projects, milestones, tasks, notes, sources, chat,
-- check-ins, questions, office hours and Showcase Days with them.
delete from public.cohorts where id in (select id from sample_cohorts);

delete from public.lessons where id in (select pg_temp.sid('lesson:' || n) from generate_series(1, 7) n);
delete from public.ideas where id in (select pg_temp.sid('idea:' || n) from generate_series(1, 13) n);
delete from public.notifications where id in (select pg_temp.sid('notification:' || n) from generate_series(1, 20) n);

-- Anything a sample person left in a real team.
delete from public.answers where mentor_id in (select id from sample_people);
delete from public.reviews where mentor_id in (select id from sample_people);
delete from public.office_hours where mentor_id in (select id from sample_people);
delete from public.chat_messages where author_id in (select id from sample_people);
delete from public.progress_updates where student_id in (select id from sample_people);
delete from public.questions where student_id in (select id from sample_people);

-- Profiles, student and mentor profiles and enrolments cascade from here.
delete from auth.users where id in (select id from sample_people);

commit;
