-- 1. Waitlist: students who finished their profile while no cohort was open
--    join automatically when an admin opens enrolment.
create function public.enrol_waitlist(p_cohort uuid)
returns void
language sql security definer set search_path = public
as $$
  with added as (
    insert into public.enrolments (cohort_id, student_id)
    select p_cohort, p.id
    from public.profiles p
    join public.student_profiles sp on sp.user_id = p.id
    where p.role = 'student' and p.status = 'active' and sp.onboarding_done
      and not exists (select 1 from public.enrolments e where e.student_id = p.id)
    on conflict do nothing
    returning student_id
  )
  insert into public.notifications (user_id, type, link)
  select student_id, 'cohort_joined', '/app' from added;
$$;
revoke execute on function public.enrol_waitlist(uuid) from public, anon, authenticated;

create function public.enrol_waitlist_on_open()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.status = 'enrolling' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    perform public.enrol_waitlist(new.id);
  end if;
  return new;
end $$;
revoke execute on function public.enrol_waitlist_on_open() from public, anon, authenticated;

create trigger cohorts_enrol_waitlist after insert or update of status on public.cohorts
for each row execute function public.enrol_waitlist_on_open();

-- Anyone already waiting on a cohort that is open right now.
select public.enrol_waitlist(id) from public.cohorts where status = 'enrolling' order by starts_on limit 1;

-- 2. Confirming teams is all or nothing, and leaves nobody out.
--    p_teams: [{name, slot, mentor, members: [{id, role}]}]
create function public.confirm_teams(p_cohort uuid, p_teams jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_weeks int;
  v_team jsonb;
  v_id uuid;
  v_mentor uuid;
  v_members uuid[];
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  select weeks into v_weeks from public.cohorts where id = p_cohort for update;
  if not found then raise exception 'That cohort no longer exists.'; end if;
  if exists (select 1 from public.teams where cohort_id = p_cohort) then
    raise exception 'This cohort already has teams.';
  end if;

  select coalesce(array_agg((m ->> 'id')::uuid), '{}') into v_members
  from jsonb_array_elements(p_teams) t, jsonb_array_elements(t -> 'members') m;
  if cardinality(v_members) <> (select count(distinct x) from unnest(v_members) x) then
    raise exception 'A student is in more than one team.';
  end if;
  if exists (
    select 1 from unnest(v_members) x
    where not exists (
      select 1 from public.enrolments e join public.profiles p on p.id = e.student_id
      where e.cohort_id = p_cohort and e.student_id = x and p.status = 'active'
    )
  ) then
    raise exception 'A student has left this cohort. Reload the page and check the teams.';
  end if;
  if exists (
    select 1 from public.enrolments e join public.profiles p on p.id = e.student_id
    where e.cohort_id = p_cohort and p.status = 'active' and p.id <> all (v_members)
  ) then
    raise exception 'A new student has joined. Reload the page and give them a team.';
  end if;

  for v_team in select * from jsonb_array_elements(p_teams) loop
    if jsonb_array_length(v_team -> 'members') = 0 then
      raise exception 'Every team needs at least one member.';
    end if;
    v_mentor := (v_team ->> 'mentor')::uuid;
    if v_mentor is not null and not exists (
      select 1 from public.mentor_profiles where user_id = v_mentor and status = 'approved'
    ) then
      raise exception 'That mentor is no longer approved. Pick another one.';
    end if;

    insert into public.teams (cohort_id, name, checkin_day_time)
    values (p_cohort, v_team ->> 'name', v_team ->> 'slot') returning id into v_id;
    insert into public.team_members (team_id, student_id, team_role)
    select v_id, (m ->> 'id')::uuid, (m ->> 'role')::public.team_role
    from jsonb_array_elements(v_team -> 'members') m;
    insert into public.team_mentors (team_id, mentor_id, is_interim_admin)
    values (v_id, coalesce(v_mentor, auth.uid()), v_mentor is null);
    perform public.create_team_project(v_id, v_weeks);
    insert into public.notifications (user_id, type, link)
    select (m ->> 'id')::uuid, 'team_ready', '/app/team/chat'
    from jsonb_array_elements(v_team -> 'members') m;
  end loop;

  update public.cohorts set status = 'active' where id = p_cohort;
  delete from public.team_suggestions where cohort_id = p_cohort;
end $$;
revoke execute on function public.confirm_teams(uuid, jsonb) from public, anon;
grant execute on function public.confirm_teams(uuid, jsonb) to authenticated;
