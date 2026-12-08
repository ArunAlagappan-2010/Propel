-- Backend for the team space, mentor portal, admin console and public pages
-- (PLAN.md phases 4-9).
--
-- Security fixes in this migration:
--   * handle_new_user() trusted `role` from sign-up metadata, so anyone could
--     sign up as an admin by passing role=admin to supabase.auth.signUp().
--     Now only 'mentor' is accepted from metadata; everyone else is a
--     student. Admins are promoted by hand.
--   * Team members could UPDATE milestones directly, which let a team approve
--     its own milestone. Status changes now go only through
--     submit_milestone() and decide_milestone().
--   * A student could post a progress update into any team's check-in. It
--     now has to be a check-in of their own team.

-- 1. Sign-up role --------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role, date_of_birth)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    case when new.raw_user_meta_data ->> 'role' = 'mentor'
      then 'mentor'::public.propel_role
      else 'student'::public.propel_role
    end,
    (new.raw_user_meta_data ->> 'date_of_birth')::date
  );
  return new;
end;
$$;

-- 2. Display names ---------------------------------------------------------------
-- profiles rows hold the date of birth, so they stay self/admin-only under RLS.
-- Signed-in users can still look up the display name, username and role of
-- other people (teammates, mentors, question askers) through this function.
create or replace function public.public_profiles(p_ids uuid[])
returns table (id uuid, display_name text, username text, role public.propel_role)
language sql stable security definer set search_path = public
as $$
  select p.id, p.display_name, p.username, p.role
  from public.profiles p
  where p.id = any(p_ids) and auth.uid() is not null;
$$;
revoke execute on function public.public_profiles(uuid[]) from public, anon;
grant execute on function public.public_profiles(uuid[]) to authenticated;

-- 3. In-app notifications (internal helper, not callable by clients) ---------
create or replace function public.notify_team(p_team uuid, p_type text, p_link text, p_include_mentors boolean)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.notifications (user_id, type, link)
  select tm.student_id, p_type, p_link from public.team_members tm where tm.team_id = p_team;
  if p_include_mentors then
    insert into public.notifications (user_id, type, link)
    select m.mentor_id, p_type, p_link from public.team_mentors m where m.team_id = p_team;
  end if;
end;
$$;
revoke execute on function public.notify_team(uuid, text, text, boolean) from public, anon, authenticated;

create or replace function public.notify_team_mentors(p_team uuid, p_type text, p_link text)
returns void
language sql security definer set search_path = public
as $$
  insert into public.notifications (user_id, type, link)
  select m.mentor_id, p_type, p_link from public.team_mentors m where m.team_id = p_team;
$$;
revoke execute on function public.notify_team_mentors(uuid, text, text) from public, anon, authenticated;

-- 4. Team project setup (admin, on team confirm) ----------------------------
-- Creates the team's project, its notes doc and the five default milestones
-- (DESIGN.md §5 trail stops). The first milestone opens; the rest stay locked.
create or replace function public.create_team_project(p_team uuid, p_weeks int default 10)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_project uuid;
  v_start date;
  v_titles text[] := array['Question', 'Sources', 'Method', 'Results', 'Showcase'];
  i int;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;

  select id into v_project from public.projects where team_id = p_team;
  if v_project is not null then return v_project; end if;

  select c.starts_on into v_start
  from public.teams t join public.cohorts c on c.id = t.cohort_id
  where t.id = p_team;

  insert into public.projects (team_id) values (p_team) returning id into v_project;
  insert into public.notes (project_id, content) values (v_project, '{}'::jsonb) on conflict do nothing;

  for i in 1..5 loop
    insert into public.milestones (project_id, position, title, due_on, status)
    values (
      v_project, i, v_titles[i],
      coalesce(v_start, current_date) + (round(p_weeks * 7.0 * i / 5))::int,
      case when i = 1 then 'open'::public.milestone_status else 'locked'::public.milestone_status end
    );
  end loop;

  return v_project;
end;
$$;
revoke execute on function public.create_team_project(uuid, int) from public, anon;
grant execute on function public.create_team_project(uuid, int) to authenticated;

-- 5. Milestone state machine -----------------------------------------------------
drop policy if exists "milestones: team members submit, mentors/admins decide" on public.milestones;

create or replace function public.submit_milestone(p_milestone uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_team uuid := public.team_id_of_milestone(p_milestone);
begin
  if not public.is_team_member(v_team) then raise exception 'Only the team can submit'; end if;
  update public.milestones set status = 'submitted'
  where id = p_milestone and status in ('open', 'changes_requested');
  if not found then raise exception 'This milestone is not open for submission'; end if;
  perform public.notify_team_mentors(v_team, 'milestone_submitted', '/mentor/reviews');
end;
$$;
revoke execute on function public.submit_milestone(uuid) from public, anon;
grant execute on function public.submit_milestone(uuid) to authenticated;

create or replace function public.decide_milestone(
  p_milestone uuid, p_decision public.review_decision, p_comments text
)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_team uuid := public.team_id_of_milestone(p_milestone);
  v_project uuid;
  v_position int;
begin
  if not (public.is_team_mentor(v_team) or public.is_admin()) then
    raise exception 'Only this team''s mentor or an admin can review';
  end if;

  update public.milestones
  set status = case when p_decision = 'approved' then 'approved'::public.milestone_status
                    else 'changes_requested'::public.milestone_status end
  where id = p_milestone and status = 'submitted'
  returning project_id, position into v_project, v_position;
  if not found then raise exception 'This milestone is not waiting for review'; end if;

  insert into public.reviews (milestone_id, mentor_id, decision, comments)
  values (p_milestone, auth.uid(), p_decision, nullif(trim(p_comments), ''));

  if p_decision = 'approved' then
    update public.milestones set status = 'open'
    where project_id = v_project and position = v_position + 1 and status = 'locked';
    update public.projects set status = 'active' where id = v_project and status = 'planning';
  end if;

  perform public.notify_team(v_team, 'milestone_' || p_decision::text, '/app/team/milestones', false);
end;
$$;
revoke execute on function public.decide_milestone(uuid, public.review_decision, text) from public, anon;
grant execute on function public.decide_milestone(uuid, public.review_decision, text) to authenticated;

-- 6. Project completion, project page draft, certificates --------------------
create or replace function public.complete_project(p_project uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_team uuid := public.team_id_of_project(p_project);
  v_slug text;
  v_name text;
begin
  if not (public.is_team_mentor(v_team) or public.is_admin()) then
    raise exception 'Only this team''s mentor or an admin can mark it complete';
  end if;

  update public.projects set status = 'complete' where id = p_project;

  select name into v_name from public.teams where id = v_team;
  v_slug := trim(both '-' from regexp_replace(lower(coalesce(v_name, 'project')), '[^a-z0-9]+', '-', 'g'))
            || '-' || substr(replace(p_project::text, '-', ''), 1, 6);

  insert into public.project_pages (project_id, slug, published)
  values (p_project, v_slug, false)
  on conflict (project_id) do nothing;

  insert into public.certificates (student_id, project_id, verify_code)
  select tm.student_id, p_project, upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10))
  from public.team_members tm
  where tm.team_id = v_team
    and not exists (
      select 1 from public.certificates c
      where c.student_id = tm.student_id and c.project_id = p_project
    );

  perform public.notify_team(v_team, 'project_complete', '/app/portfolio', false);
  select slug into v_slug from public.project_pages where project_id = p_project;
  return v_slug;
end;
$$;
revoke execute on function public.complete_project(uuid) from public, anon;
grant execute on function public.complete_project(uuid) to authenticated;

-- 7. Answered questions --------------------------------------------------------
create or replace function public.mark_question_answered()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_team uuid;
  v_student uuid;
begin
  update public.questions set status = 'answered' where id = new.question_id
  returning team_id, student_id into v_team, v_student;
  insert into public.notifications (user_id, type, link)
  values (v_student, 'question_answered', '/app/mentors');
  return new;
end;
$$;
drop trigger if exists answers_mark_question on public.answers;
create trigger answers_mark_question after insert on public.answers
for each row execute function public.mark_question_answered();

-- 8. Progress updates belong to your own team's check-ins ---------------------
drop policy if exists "progress_updates: the author writes their own" on public.progress_updates;
create policy "progress_updates: the author writes their own" on public.progress_updates
for insert to authenticated
with check (student_id = auth.uid() and public.is_team_member(public.team_id_of_check_in(check_in_id)));

-- 9. Public pages (readable signed-out) --------------------------------------
create or replace function public.get_public_project(p_slug text)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'slug', pp.slug,
    'question', pr.question,
    'summary', pr.summary,
    'team', t.name,
    'cohort', jsonb_build_object('name', c.name, 'starts_on', c.starts_on, 'weeks', c.weeks),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.display_name, 'username', p.username, 'role', tm.team_role))
      from public.team_members tm join public.profiles p on p.id = tm.student_id
      where tm.team_id = t.id), '[]'::jsonb),
    'mentors', coalesce((
      select jsonb_agg(p.display_name)
      from public.team_mentors m join public.profiles p on p.id = m.mentor_id
      where m.team_id = t.id), '[]'::jsonb),
    'sources', coalesce((
      select jsonb_agg(jsonb_build_object('title', s.title, 'url', s.url, 'citation', s.citation_apa) order by s.title)
      from public.sources s where s.project_id = pr.id), '[]'::jsonb),
    'abstract', (select ss.abstract from public.showcase_slots ss where ss.team_id = t.id limit 1),
    'recording_url', (select sh.recording_url from public.showcases sh where sh.cohort_id = c.id limit 1)
  )
  from public.project_pages pp
  join public.projects pr on pr.id = pp.project_id
  join public.teams t on t.id = pr.team_id
  join public.cohorts c on c.id = t.cohort_id
  where pp.slug = p_slug and pp.published;
$$;

create or replace function public.list_public_projects()
returns table (slug text, question text, team text, cohort text, cohort_id uuid, starts_on date)
language sql stable security definer set search_path = public
as $$
  select pp.slug, pr.question, t.name, c.name, c.id, c.starts_on
  from public.project_pages pp
  join public.projects pr on pr.id = pp.project_id
  join public.teams t on t.id = pr.team_id
  join public.cohorts c on c.id = t.cohort_id
  where pp.published
  order by c.starts_on desc, t.name;
$$;

create or replace function public.get_public_portfolio(p_username text)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'name', p.display_name,
    'username', p.username,
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', pp.slug, 'question', pr.question, 'team', t.name, 'role', tm.team_role,
        'cohort', c.name, 'starts_on', c.starts_on, 'weeks', c.weeks,
        'certificate', (select ce.verify_code from public.certificates ce
                        where ce.student_id = p.id and ce.project_id = pr.id limit 1)
      ) order by c.starts_on desc)
      from public.team_members tm
      join public.teams t on t.id = tm.team_id
      join public.cohorts c on c.id = t.cohort_id
      join public.projects pr on pr.team_id = t.id
      join public.project_pages pp on pp.project_id = pr.id and pp.published
      where tm.student_id = p.id), '[]'::jsonb)
  )
  from public.profiles p
  where p.username = p_username and p.role = 'student' and p.status = 'active';
$$;

create or replace function public.verify_certificate(p_code text)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'code', ce.verify_code,
    'name', p.display_name,
    'project', pr.question,
    'team', t.name,
    'cohort', c.name,
    'starts_on', c.starts_on,
    'weeks', c.weeks,
    'slug', (select pp.slug from public.project_pages pp where pp.project_id = pr.id and pp.published)
  )
  from public.certificates ce
  join public.profiles p on p.id = ce.student_id
  join public.projects pr on pr.id = ce.project_id
  join public.teams t on t.id = pr.team_id
  join public.cohorts c on c.id = t.cohort_id
  where ce.verify_code = upper(p_code);
$$;

grant execute on function public.get_public_project(text) to anon, authenticated;
grant execute on function public.list_public_projects() to anon, authenticated;
grant execute on function public.get_public_portfolio(text) to anon, authenticated;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- 10. Project files (Storage) ---------------------------------------------------
-- Objects live at "<project_id>/<filename>"; access follows team access.
insert into storage.buckets (id, name, public)
values ('project-files', 'project-files', false)
on conflict (id) do nothing;

create or replace function public.can_access_project_path(p_name text)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  v_project uuid;
begin
  begin
    v_project := (storage.foldername(p_name))[1]::uuid;
  exception when others then
    return false;
  end;
  return public.can_access_team(public.team_id_of_project(v_project));
end;
$$;

drop policy if exists "project-files: team access read" on storage.objects;
create policy "project-files: team access read" on storage.objects
for select to authenticated
using (bucket_id = 'project-files' and public.can_access_project_path(name));

drop policy if exists "project-files: team access write" on storage.objects;
create policy "project-files: team access write" on storage.objects
for insert to authenticated
with check (bucket_id = 'project-files' and public.can_access_project_path(name));

drop policy if exists "project-files: team access delete" on storage.objects;
create policy "project-files: team access delete" on storage.objects
for delete to authenticated
using (bucket_id = 'project-files' and public.can_access_project_path(name));
