-- Security follow-up to 20261208164106_security_hardening.
--
-- 1. Consent before use: only an active student can save an onboarding
--    profile or enrol. Suspended accounts lose team and mentor access here,
--    not just in the pages.
-- 2. Publishing: a team could publish its page before the project was
--    complete, or create one with any address. Teams may now only switch
--    `published` on the page complete_project() made, once it is complete.
-- 3. Lessons: a mentor could insert a lesson already published, or in
--    someone else's name.
-- 4. Showcase slots: a team could reorder, add or remove slots. It may now
--    only edit its own abstract and slides.
-- 5. Audit log: any signed-in user could write entries. Admins only.
-- 6. Certificates: verify codes came from random(), which is guessable.
--    A mentor also can't complete a project with unapproved milestones.
-- 7. Parental consent expiry: deletion now needs a reminder that really went
--    out at least 7 days earlier, and a new parent address restarts the clock.
-- 8. Uploads are capped at 30 MB by the bucket itself.

-- 1 ---------------------------------------------------------------------------
create function public.is_active_student()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'student' and status = 'active'
  );
$$;
revoke execute on function public.is_active_student() from public, anon;
grant execute on function public.is_active_student() to authenticated;

drop policy if exists "student_profiles: self writes" on public.student_profiles;
create policy "student_profiles: self writes" on public.student_profiles
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_active_student());

drop policy if exists "enrolments: self enrols" on public.enrolments;
create policy "enrolments: self enrols" on public.enrolments
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and public.is_active_student()
    and exists (select 1 from public.cohorts c where c.id = cohort_id and c.status = 'enrolling')
  );

create or replace function public.is_team_member(p_team_id uuid)
returns boolean
language sql security definer stable set search_path = public
as $$
  select exists (
    select 1
    from public.team_members tm
    join public.profiles p on p.id = tm.student_id
    where tm.team_id = p_team_id and tm.student_id = auth.uid() and p.status = 'active'
  );
$$;

create or replace function public.is_team_mentor(p_team_id uuid)
returns boolean
language sql security definer stable set search_path = public
as $$
  select exists (
    select 1
    from public.team_mentors tm
    join public.profiles p on p.id = tm.mentor_id
    where tm.team_id = p_team_id and tm.mentor_id = auth.uid() and p.status <> 'suspended'
  );
$$;

create or replace function public.is_approved_mentor()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.mentor_profiles m on m.user_id = p.id
    where p.id = auth.uid() and p.role = 'mentor' and p.status <> 'suspended'
      and m.status = 'approved'
  );
$$;

-- 2 ---------------------------------------------------------------------------
drop policy if exists "project_pages: team publishes, admins manage" on public.project_pages;
create policy "project_pages: admins manage" on public.project_pages
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy "project_pages: team publishes a complete project" on public.project_pages
  for update to authenticated
  using (public.can_access_team(public.team_id_of_project(project_id)))
  with check (
    public.can_access_team(public.team_id_of_project(project_id))
    and (
      not published
      or exists (select 1 from public.projects p where p.id = project_id and p.status = 'complete')
    )
  );

create function public.lock_project_page_address()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon')
     and not public.is_admin()
     and (new.project_id is distinct from old.project_id or new.slug is distinct from old.slug) then
    raise exception 'A project page''s address can''t be changed';
  end if;
  return new;
end;
$$;
create trigger project_pages_lock_address
  before update on public.project_pages
  for each row execute function public.lock_project_page_address();

-- 3 ---------------------------------------------------------------------------
drop policy if exists "lessons: mentors draft, admins publish" on public.lessons;
create policy "lessons: mentors draft, admins publish" on public.lessons
  for insert to authenticated
  with check (
    public.is_admin()
    or (public.is_approved_mentor() and status = 'draft' and created_by = auth.uid())
  );

drop policy if exists "ideas: mentors and admins write" on public.ideas;
create policy "ideas: mentors and admins write" on public.ideas
  for insert to authenticated
  with check (
    public.is_admin() or (public.is_approved_mentor() and created_by = auth.uid())
  );

-- 4 ---------------------------------------------------------------------------
drop policy if exists "showcase_slots: team uploads, admins manage" on public.showcase_slots;
create policy "showcase_slots: admins manage" on public.showcase_slots
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy "showcase_slots: team edits its own" on public.showcase_slots
  for update to authenticated
  using (public.can_access_team(team_id))
  with check (public.can_access_team(team_id));

create function public.lock_showcase_slot_order()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon')
     and not public.is_admin()
     and (new.showcase_id is distinct from old.showcase_id
          or new.team_id is distinct from old.team_id
          or new.position is distinct from old.position) then
    raise exception 'Only an admin can change the run order';
  end if;
  return new;
end;
$$;
create trigger showcase_slots_lock_order
  before update on public.showcase_slots
  for each row execute function public.lock_showcase_slot_order();

-- 5 ---------------------------------------------------------------------------
create or replace function public.log_audit_event(p_action text, p_detail jsonb default '{}'::jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  insert into public.audit_log (actor_id, action, detail)
  values (auth.uid(), p_action, p_detail);
end;
$$;

-- 6 ---------------------------------------------------------------------------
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
  if not public.is_admin() and exists (
    select 1 from public.milestones where project_id = p_project and status <> 'approved'
  ) then
    raise exception 'Every milestone has to be approved first';
  end if;

  update public.projects set status = 'complete' where id = p_project;

  select name into v_name from public.teams where id = v_team;
  v_slug := trim(both '-' from regexp_replace(lower(coalesce(v_name, 'project')), '[^a-z0-9]+', '-', 'g'))
            || '-' || substr(replace(p_project::text, '-', ''), 1, 6);

  insert into public.project_pages (project_id, slug, published)
  values (p_project, v_slug, false)
  on conflict (project_id) do nothing;

  insert into public.certificates (student_id, project_id, verify_code)
  select tm.student_id, p_project, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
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

-- 7 ---------------------------------------------------------------------------
create or replace function public.request_parental_consent(p_parent_email text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_token uuid;
  v_status public.consent_status;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select status into v_status
  from public.parental_consents
  where student_id = auth.uid();

  if v_status = 'approved' then
    return null;
  end if;

  insert into public.parental_consents as pc (student_id, parent_email)
  values (auth.uid(), p_parent_email)
  on conflict (student_id) do update
    set parent_email = excluded.parent_email,
        status = 'pending',
        token = case when pc.parent_email is distinct from excluded.parent_email
                     then gen_random_uuid() else pc.token end,
        created_at = case when pc.parent_email is distinct from excluded.parent_email
                          then now() else pc.created_at end,
        reminder_sent_at = case when pc.parent_email is distinct from excluded.parent_email
                                then null else pc.reminder_sent_at end
  returning token into v_token;

  return v_token;
end;
$$;

-- The old job marked reminders as sent without sending anything. The daily
-- job in the app now emails the reminder, records it, then calls this.
drop function public.expire_stale_consents();
create function public.delete_unanswered_consents()
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  v_count integer;
begin
  delete from auth.users u
  using public.parental_consents pc, public.profiles p
  where pc.student_id = u.id
    and p.id = u.id
    and p.status = 'consent_pending'
    and pc.status = 'pending'
    and pc.created_at < now() - interval '14 days'
    and pc.reminder_sent_at < now() - interval '7 days';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.delete_unanswered_consents() from public, anon, authenticated;
grant execute on function public.delete_unanswered_consents() to service_role;

-- 8 ---------------------------------------------------------------------------
update storage.buckets set file_size_limit = 30 * 1024 * 1024 where id = 'project-files';
