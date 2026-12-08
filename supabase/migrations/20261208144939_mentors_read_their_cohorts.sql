-- Mentors can read the cohorts of teams they mentor, including finished ones.
--
-- Until now the only non-admin cohort policy allowed running cohorts or a
-- student's own enrolment, so a mentor's past projects (completed cohorts)
-- came back with no cohort name. The check goes through a security-definer
-- helper so this policy doesn't depend on team_mentors' own RLS.

create function public.mentors_cohort(p_cohort_id uuid)
returns boolean
language sql security definer stable set search_path = public
as $$
  select exists (
    select 1
    from public.team_mentors tm
    join public.teams t on t.id = tm.team_id
    where t.cohort_id = p_cohort_id and tm.mentor_id = auth.uid()
  );
$$;

-- Signed-in only, like the other RLS helpers.
revoke execute on function public.mentors_cohort(uuid) from public, anon;
grant execute on function public.mentors_cohort(uuid) to authenticated;

create policy "cohorts: mentors read cohorts of their teams"
  on public.cohorts for select to authenticated
  using (public.mentors_cohort(id));
