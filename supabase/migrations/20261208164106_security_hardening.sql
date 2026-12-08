-- Security hardening (audit 2026-12-08).
--
-- 1. Privilege escalation: "profiles: a user updates their own row" let any
--    signed-in user set their own role to 'admin' or their status to
--    'active' (skipping parental consent) straight through the REST API.
--    Role and status may now only change by an admin, or inside a
--    security-definer function (activate_adult_student, decide_parental_consent).
-- 2. Mentor self-approval: a mentor applicant could insert their
--    mentor_profiles row already 'approved'. New rows from non-admins must
--    start 'pending'.
-- 3. Unvetted mentors: policies that granted every role='mentor' account
--    read access to all students' questions now require an approved mentor.
-- 4. Forged authorship: answers and reviews must carry the caller's own id.
-- 5. Projects: only mentors/admins (via complete_project/decide_milestone)
--    may change a project's status or move it to another team.
-- 6. Enrolment: students can only enrol themselves in a cohort that is open.
-- 7. Admin powers need a second factor at the database too (aal2), not just
--    in the admin pages.
-- 8. Internal helpers (notify_*, expire_stale_consents) are no longer
--    callable from the API.
-- 9. Stored links must be http(s), so a javascript: link can't be saved.

-- 7 ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_profile_role() = 'admin'
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

-- 1 ---------------------------------------------------------------------------
create or replace function public.lock_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- current_user is 'authenticated'/'anon' only for direct API writes;
  -- security-definer functions run as their owner and pass through.
  if current_user in ('authenticated', 'anon')
     and not public.is_admin()
     and (new.role is distinct from old.role
          or new.status is distinct from old.status
          or new.id is distinct from old.id) then
    raise exception 'Only an admin can change role or account status';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_lock_privileged on public.profiles;
create trigger profiles_lock_privileged
  before update on public.profiles
  for each row execute function public.lock_profile_privileged_columns();

-- 2 ---------------------------------------------------------------------------
create or replace function public.lock_mentor_status_for_self()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status is distinct from 'pending' and not public.is_admin() then
      raise exception 'New mentor applications start as pending';
    end if;
  elsif new.status is distinct from old.status and not public.is_admin() then
    raise exception 'Only an admin can change a mentor''s approval status';
  end if;
  return new;
end;
$$;

drop trigger if exists mentor_profiles_lock_status on public.mentor_profiles;
create trigger mentor_profiles_lock_status
  before insert or update on public.mentor_profiles
  for each row execute function public.lock_mentor_status_for_self();

-- 3 ---------------------------------------------------------------------------
create or replace function public.is_approved_mentor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.mentor_profiles m on m.user_id = p.id
    where p.id = auth.uid() and p.role = 'mentor' and m.status = 'approved'
  );
$$;
revoke execute on function public.is_approved_mentor() from public, anon;
grant execute on function public.is_approved_mentor() to authenticated;

drop policy if exists "questions: team + mentors + admins read" on public.questions;
create policy "questions: team + mentors + admins read" on public.questions
  for select to authenticated
  using (public.can_access_team(team_id) or public.is_approved_mentor());

drop policy if exists "answers: same read rule as the question" on public.answers;
create policy "answers: same read rule as the question" on public.answers
  for select to authenticated
  using (exists (
    select 1 from public.questions q
    where q.id = answers.question_id
      and (public.can_access_team(q.team_id) or public.is_approved_mentor())
  ));

-- 4 ---------------------------------------------------------------------------
drop policy if exists "answers: mentors and admins answer" on public.answers;
create policy "answers: mentors and admins answer" on public.answers
  for insert to authenticated
  with check (mentor_id = auth.uid() and (public.is_approved_mentor() or public.is_admin()));

drop policy if exists "reviews: assigned mentor or admin writes" on public.reviews;
create policy "reviews: assigned mentor or admin writes" on public.reviews
  for insert to authenticated
  with check (
    mentor_id = auth.uid()
    and (public.is_team_mentor(public.team_id_of_milestone(milestone_id)) or public.is_admin())
  );

drop policy if exists "ideas: mentors and admins write" on public.ideas;
create policy "ideas: mentors and admins write" on public.ideas
  for insert to authenticated
  with check (public.is_approved_mentor() or public.is_admin());

drop policy if exists "lessons: mentors draft, admins publish" on public.lessons;
create policy "lessons: mentors draft, admins publish" on public.lessons
  for insert to authenticated
  with check (public.is_approved_mentor() or public.is_admin());

-- 5 ---------------------------------------------------------------------------
create or replace function public.lock_project_status()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon')
     and not public.is_admin()
     and (new.status is distinct from old.status or new.team_id is distinct from old.team_id) then
    raise exception 'Project status changes go through milestone reviews';
  end if;
  return new;
end;
$$;

drop trigger if exists projects_lock_status on public.projects;
create trigger projects_lock_status
  before update on public.projects
  for each row execute function public.lock_project_status();

-- 6 ---------------------------------------------------------------------------
drop policy if exists "enrolments: self enrols" on public.enrolments;
create policy "enrolments: self enrols" on public.enrolments
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and exists (select 1 from public.cohorts c where c.id = cohort_id and c.status = 'enrolling')
  );

-- 8 ---------------------------------------------------------------------------
revoke execute on function public.notify_team(uuid, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.notify_team_mentors(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.expire_stale_consents() from public, anon, authenticated;

-- 9 ---------------------------------------------------------------------------
alter table public.sources
  add constraint sources_url_http check (url is null or url ~* '^https?://');
alter table public.check_ins
  add constraint check_ins_meeting_url_https check (meeting_url is null or meeting_url ~* '^https://');
alter table public.office_hours
  add constraint office_hours_meeting_url_https check (meeting_url is null or meeting_url ~* '^https://');
alter table public.showcases
  add constraint showcases_recording_url_https check (recording_url is null or recording_url ~* '^https://');
