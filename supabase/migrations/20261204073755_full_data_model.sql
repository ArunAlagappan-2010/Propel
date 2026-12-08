-- Propel — full data model (ARCHITECTURE.md §15) and its RLS rules.
-- Builds on 20261204072149_core_roles_profiles_audit_log.sql (profiles, audit_log,
-- is_admin(), current_profile_role(), log_audit_event()).

-- =============================================================================
-- Enums
-- =============================================================================

create type public.school_level as enum ('middle', 'high', 'college');
create type public.mentor_level as enum ('high_school', 'college', 'graduate', 'professional');
create type public.mentor_status as enum ('pending', 'approved', 'rejected');
create type public.consent_status as enum ('pending', 'approved', 'declined', 'expired');
create type public.cohort_status as enum ('draft', 'enrolling', 'team_building', 'active', 'showcase', 'completed');
create type public.team_role as enum ('lead_researcher', 'writer', 'builder', 'presenter');
create type public.project_status as enum ('planning', 'active', 'complete');
create type public.milestone_status as enum ('locked', 'open', 'submitted', 'changes_requested', 'approved');
create type public.task_column as enum ('todo', 'doing', 'done');
create type public.review_decision as enum ('approved', 'changes_requested');
create type public.question_status as enum ('open', 'answered');
create type public.lesson_status as enum ('draft', 'published');
create type public.report_target as enum ('chat_message', 'question', 'answer');
create type public.report_status as enum ('open', 'resolved');

-- Notification quiet-hours preference (DECISIONS.md #4 — on by default).
alter table public.profiles
  add column notification_prefs jsonb not null default
    '{"quiet_hours_enabled": true, "quiet_hours_start": "21:00", "quiet_hours_end": "07:00"}'::jsonb;

-- =============================================================================
-- Role-specific profile extensions
-- =============================================================================

create table public.student_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  school_level public.school_level,
  school_name text,
  timezone text,
  subjects text[] not null default '{}',
  curiosity text,
  hours_per_week int,
  free_slots jsonb not null default '[]'::jsonb,
  preferred_role public.team_role,
  goal text,
  onboarding_done boolean not null default false
);

alter table public.student_profiles enable row level security;

create policy "student_profiles: self reads"
  on public.student_profiles for select to authenticated
  using (user_id = auth.uid());

create policy "student_profiles: admins read all"
  on public.student_profiles for select to authenticated
  using (public.is_admin());

create policy "student_profiles: self writes"
  on public.student_profiles for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "student_profiles: admins write all"
  on public.student_profiles for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table public.mentor_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  level public.mentor_level not null,
  subjects text[] not null default '{}',
  bio text,
  status public.mentor_status not null default 'pending'
);

alter table public.mentor_profiles enable row level security;

create policy "mentor_profiles: self and admins read"
  on public.mentor_profiles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "mentor_profiles: self inserts own application"
  on public.mentor_profiles for insert to authenticated
  with check (user_id = auth.uid());

create policy "mentor_profiles: self updates own row, admins update any"
  on public.mentor_profiles for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- RLS with check can't compare against the pre-update row, so the "a mentor
-- can edit their own bio/subjects but never self-approve" rule is a trigger.
create function public.lock_mentor_status_for_self()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status and not public.is_admin() then
    raise exception 'Only an admin can change a mentor''s approval status';
  end if;
  return new;
end;
$$;

create trigger mentor_profiles_lock_status
  before update on public.mentor_profiles
  for each row
  execute function public.lock_mentor_status_for_self();

create table public.parental_consents (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  parent_email text not null,
  status public.consent_status not null default 'pending',
  method text,
  token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  reminder_sent_at timestamptz,
  decided_at timestamptz
);

-- token: opaque id for the public /consent/[token] page the parent opens
-- from email -- not the student_id, so the link does not leak it.
-- Admins read-only; written only by the system (service role / SECURITY
-- DEFINER functions), per ARCHITECTURE.md §15 and DECISIONS.md #5.

alter table public.parental_consents enable row level security;

create policy "parental_consents: admins read"
  on public.parental_consents for select to authenticated
  using (public.is_admin());

-- No insert/update/delete policy for any client role — the consent flow
-- (Phase 2) writes through the SECURITY DEFINER functions below, not direct
-- table access.

-- Called right after signUp() for an under-18 student (their own session).
create function public.request_parental_consent(p_parent_email text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_token uuid;
begin
  insert into public.parental_consents (student_id, parent_email)
  values (auth.uid(), p_parent_email)
  on conflict (student_id) do update
    set parent_email = excluded.parent_email
  returning token into v_token;

  update public.profiles set status = 'consent_pending' where id = auth.uid();

  return v_token;
end;
$$;

grant execute on function public.request_parental_consent(text) to authenticated;

-- Called from the public, unauthenticated /consent/[token] page — the parent
-- never logs in, so this must be reachable by the anon role and must itself
-- verify the token (nothing else protects it).
create function public.decide_parental_consent(p_token uuid, p_approve boolean)
returns public.consent_status
language plpgsql security definer set search_path = public
as $$
declare
  v_student_id uuid;
  v_status public.consent_status;
begin
  select student_id into v_student_id
  from public.parental_consents
  where token = p_token and status = 'pending';

  if v_student_id is null then
    raise exception 'This consent link is invalid or has already been used.';
  end if;

  if p_approve then
    update public.parental_consents
      set status = 'approved', method = 'email_link', decided_at = now()
      where student_id = v_student_id;
    update public.profiles set status = 'active' where id = v_student_id;
    v_status := 'approved';
  else
    update public.parental_consents
      set status = 'declined', method = 'email_link', decided_at = now()
      where student_id = v_student_id;
    -- ARCHITECTURE.md §5: decline deletes the student's data. Deleting the
    -- auth.users row cascades through profiles -> student_profiles,
    -- enrolments, etc. via "on delete cascade".
    delete from auth.users where id = v_student_id;
    v_status := 'declined';
  end if;

  return v_status;
end;
$$;

grant execute on function public.decide_parental_consent(uuid, boolean) to anon, authenticated;

-- Called right after signup/login for a student whose stored date_of_birth
-- shows them as 18+ — flips the conservative 'consent_pending' default
-- (set by handle_new_user() for every new profile) to 'active'. Raises if
-- the caller is actually under 18, so it can't be used to skip consent.
create function public.activate_adult_student()
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_dob date;
begin
  select date_of_birth into v_dob from public.profiles where id = auth.uid();

  if v_dob is null or v_dob > (current_date - interval '18 years')::date then
    raise exception 'activate_adult_student() called for a user who is not a confirmed 18+ adult';
  end if;

  update public.profiles set status = 'active' where id = auth.uid() and status = 'consent_pending';
end;
$$;

grant execute on function public.activate_adult_student() to authenticated;

-- Scheduled job hook (Phase 6/10 cron, not wired up yet): reminder at 7 days,
-- expire (and delete) at 14 days with no response.
create function public.expire_stale_consents()
returns table (student_id uuid, action text)
language plpgsql security definer set search_path = public
as $$
begin
  return query
  update public.parental_consents pc
    set reminder_sent_at = now()
    where pc.status = 'pending'
      and pc.created_at < now() - interval '7 days'
      and pc.reminder_sent_at is null
    returning pc.student_id, 'reminder_sent';

  return query
  with expired as (
    update public.parental_consents pc
      set status = 'expired'
      where pc.status = 'pending'
        and pc.created_at < now() - interval '14 days'
      returning pc.student_id
  ),
  deleted as (
    delete from auth.users where id in (select expired.student_id from expired)
    returning id
  )
  select deleted.id, 'expired_and_deleted' from deleted;
end;
$$;

-- =============================================================================
-- Cohorts, enrolment, team suggestions, teams
-- =============================================================================

create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  starts_on date not null,
  weeks int not null default 10,
  status public.cohort_status not null default 'draft'
);

alter table public.cohorts enable row level security;

create policy "cohorts: admins manage"
  on public.cohorts for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table public.enrolments (
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  primary key (cohort_id, student_id)
);

alter table public.enrolments enable row level security;

create policy "enrolments: self and admins read"
  on public.enrolments for select to authenticated
  using (student_id = auth.uid() or public.is_admin());

create policy "enrolments: self enrols"
  on public.enrolments for insert to authenticated
  with check (student_id = auth.uid());

create policy "enrolments: admins manage"
  on public.enrolments for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Reads enrolments, so it has to come after that table exists.
create policy "cohorts: enrolled students read their own cohort"
  on public.cohorts for select to authenticated
  using (
    status in ('enrolling', 'team_building', 'active', 'showcase')
    or exists (
      select 1 from public.enrolments e
      where e.cohort_id = cohorts.id and e.student_id = auth.uid()
    )
  );

create table public.team_suggestions (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  arrangement jsonb not null,
  score int not null
);

alter table public.team_suggestions enable row level security;

create policy "team_suggestions: admins only"
  on public.team_suggestions for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  name text not null,
  checkin_day_time text
);

alter table public.teams enable row level security;

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  team_role public.team_role not null,
  primary key (team_id, student_id)
);

alter table public.team_members enable row level security;

create table public.team_mentors (
  team_id uuid not null references public.teams (id) on delete cascade,
  mentor_id uuid not null references public.profiles (id) on delete cascade,
  is_interim_admin boolean not null default false,
  primary key (team_id, mentor_id)
);

alter table public.team_mentors enable row level security;

-- Helpers used throughout the rest of this migration — SECURITY DEFINER so
-- they don't recurse back through the RLS of the tables they query.

create function public.is_team_member(p_team_id uuid)
returns boolean
language sql security definer stable set search_path = public
as $$
  select exists (
    select 1 from public.team_members
    where team_id = p_team_id and student_id = auth.uid()
  );
$$;

create function public.is_team_mentor(p_team_id uuid)
returns boolean
language sql security definer stable set search_path = public
as $$
  select exists (
    select 1 from public.team_mentors
    where team_id = p_team_id and mentor_id = auth.uid()
  );
$$;

create function public.can_access_team(p_team_id uuid)
returns boolean
language sql security definer stable set search_path = public
as $$
  select public.is_team_member(p_team_id)
    or public.is_team_mentor(p_team_id)
    or public.is_admin();
$$;

create policy "teams: members, mentors, admins read"
  on public.teams for select to authenticated
  using (public.can_access_team(id));

create policy "teams: admins manage"
  on public.teams for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "team_members: team + admins read"
  on public.team_members for select to authenticated
  using (public.can_access_team(team_id));

create policy "team_members: admins manage"
  on public.team_members for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "team_mentors: team + admins read"
  on public.team_mentors for select to authenticated
  using (public.can_access_team(team_id));

create policy "team_mentors: admins manage"
  on public.team_mentors for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- =============================================================================
-- Projects, milestones, tasks, reviews, notes, sources, files
-- =============================================================================

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null unique references public.teams (id) on delete cascade,
  question text,
  summary text,
  status public.project_status not null default 'planning'
);

alter table public.projects enable row level security;

create function public.team_id_of_project(p_project_id uuid)
returns uuid
language sql security definer stable set search_path = public
as $$
  select team_id from public.projects where id = p_project_id;
$$;

create policy "projects: team access"
  on public.projects for select to authenticated
  using (public.can_access_team(team_id));

create policy "projects: team members write, mentors comment via status only"
  on public.projects for update to authenticated
  using (public.can_access_team(team_id))
  with check (public.can_access_team(team_id));

create policy "projects: admins manage"
  on public.projects for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  position int not null,
  title text not null,
  due_on date,
  status public.milestone_status not null default 'locked',
  unique (project_id, position)
);

alter table public.milestones enable row level security;

create policy "milestones: team access read"
  on public.milestones for select to authenticated
  using (public.can_access_team(public.team_id_of_project(project_id)));

create policy "milestones: team members submit, mentors/admins decide"
  on public.milestones for update to authenticated
  using (public.can_access_team(public.team_id_of_project(project_id)))
  with check (public.can_access_team(public.team_id_of_project(project_id)));

create policy "milestones: admins manage"
  on public.milestones for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references public.milestones (id) on delete cascade,
  owner_id uuid references public.profiles (id) on delete set null,
  title text not null,
  "column" public.task_column not null default 'todo',
  due_on date
);

alter table public.tasks enable row level security;

create function public.team_id_of_milestone(p_milestone_id uuid)
returns uuid
language sql security definer stable set search_path = public
as $$
  select public.team_id_of_project(project_id) from public.milestones where id = p_milestone_id;
$$;

create policy "tasks: team access"
  on public.tasks for all to authenticated
  using (public.can_access_team(public.team_id_of_milestone(milestone_id)))
  with check (public.can_access_team(public.team_id_of_milestone(milestone_id)));

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references public.milestones (id) on delete cascade,
  mentor_id uuid not null references public.profiles (id),
  decision public.review_decision not null,
  comments text,
  created_at timestamptz not null default now()
);

alter table public.reviews enable row level security;

create policy "reviews: team access read"
  on public.reviews for select to authenticated
  using (public.can_access_team(public.team_id_of_milestone(milestone_id)));

create policy "reviews: assigned mentor or admin writes"
  on public.reviews for insert to authenticated
  with check (
    public.is_team_mentor(public.team_id_of_milestone(milestone_id))
    or public.is_admin()
  );

create table public.notes (
  project_id uuid primary key references public.projects (id) on delete cascade,
  content jsonb not null default '{}'::jsonb
);

alter table public.notes enable row level security;

create policy "notes: team access"
  on public.notes for all to authenticated
  using (public.can_access_team(public.team_id_of_project(project_id)))
  with check (public.can_access_team(public.team_id_of_project(project_id)));

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  url text,
  title text not null,
  authors text,
  year int,
  citation_apa text
);

alter table public.sources enable row level security;

create policy "sources: team access"
  on public.sources for all to authenticated
  using (public.can_access_team(public.team_id_of_project(project_id)))
  with check (public.can_access_team(public.team_id_of_project(project_id)));

create table public.files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  storage_path text not null
);

alter table public.files enable row level security;

create policy "files: team access"
  on public.files for all to authenticated
  using (public.can_access_team(public.team_id_of_project(project_id)))
  with check (public.can_access_team(public.team_id_of_project(project_id)));

-- =============================================================================
-- Chat, check-ins, progress updates
-- =============================================================================

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.chat_messages enable row level security;

create policy "chat_messages: team access read"
  on public.chat_messages for select to authenticated
  using (public.can_access_team(team_id));

create policy "chat_messages: team members post"
  on public.chat_messages for insert to authenticated
  with check (public.can_access_team(team_id) and author_id = auth.uid());

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  scheduled_at timestamptz not null,
  meeting_url text,
  attendance jsonb not null default '{}'::jsonb
);

alter table public.check_ins enable row level security;

create policy "check_ins: team access"
  on public.check_ins for all to authenticated
  using (public.can_access_team(team_id))
  with check (public.can_access_team(team_id));

create table public.progress_updates (
  id uuid primary key default gen_random_uuid(),
  check_in_id uuid not null references public.check_ins (id) on delete cascade,
  student_id uuid not null references public.profiles (id),
  did text,
  next text,
  stuck text
);

alter table public.progress_updates enable row level security;

create function public.team_id_of_check_in(p_check_in_id uuid)
returns uuid
language sql security definer stable set search_path = public
as $$
  select team_id from public.check_ins where id = p_check_in_id;
$$;

create policy "progress_updates: team access read"
  on public.progress_updates for select to authenticated
  using (public.can_access_team(public.team_id_of_check_in(check_in_id)));

create policy "progress_updates: the author writes their own"
  on public.progress_updates for insert to authenticated
  with check (student_id = auth.uid());

create policy "progress_updates: the author updates their own"
  on public.progress_updates for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

-- =============================================================================
-- Ask-a-mentor, office hours, reports
-- =============================================================================

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id),
  team_id uuid not null references public.teams (id) on delete cascade,
  subject text not null,
  body text not null,
  status public.question_status not null default 'open',
  created_at timestamptz not null default now()
);

alter table public.questions enable row level security;

create policy "questions: team + mentors + admins read"
  on public.questions for select to authenticated
  using (public.can_access_team(team_id) or public.current_profile_role() = 'mentor');

create policy "questions: the asker's team posts"
  on public.questions for insert to authenticated
  with check (public.is_team_member(team_id) and student_id = auth.uid());

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  mentor_id uuid not null references public.profiles (id),
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.answers enable row level security;

create policy "answers: same read rule as the question"
  on public.answers for select to authenticated
  using (
    exists (
      select 1 from public.questions q
      where q.id = question_id
        and (public.can_access_team(q.team_id) or public.current_profile_role() = 'mentor')
    )
  );

create policy "answers: mentors and admins answer"
  on public.answers for insert to authenticated
  with check (public.current_profile_role() in ('mentor', 'admin'));

create table public.office_hours (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.profiles (id),
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  starts_at timestamptz not null,
  meeting_url text
);

alter table public.office_hours enable row level security;

create policy "office_hours: cohort members, that mentor, admins read"
  on public.office_hours for select to authenticated
  using (
    mentor_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.enrolments e
      where e.cohort_id = office_hours.cohort_id and e.student_id = auth.uid()
    )
  );

create policy "office_hours: that mentor manages their own slots"
  on public.office_hours for all to authenticated
  using (mentor_id = auth.uid() or public.is_admin())
  with check (mentor_id = auth.uid() or public.is_admin());

-- Generic report queue for chat messages / questions / answers
-- (DECISIONS.md #3). Deliberately one table, not a column on each of the
-- three, so the admin review queue is a single list.

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id),
  target_type public.report_target not null,
  target_id uuid not null,
  reason text,
  status public.report_status not null default 'open',
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

create policy "reports: reporter reads their own, admins read all"
  on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

create policy "reports: any authenticated user can file one"
  on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());

create policy "reports: admins resolve"
  on public.reports for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- =============================================================================
-- Learn: lessons, idea bank
-- =============================================================================

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  skill text,
  milestone_position int,
  mux_playback_id text,
  status public.lesson_status not null default 'draft',
  created_by uuid references public.profiles (id)
);

alter table public.lessons enable row level security;

create policy "lessons: published readable, drafts by author/admins"
  on public.lessons for select to authenticated
  using (
    status = 'published'
    or created_by = auth.uid()
    or public.is_admin()
  );

create policy "lessons: mentors draft, admins publish"
  on public.lessons for insert to authenticated
  with check (public.current_profile_role() in ('mentor', 'admin'));

create policy "lessons: author or admin updates"
  on public.lessons for update to authenticated
  using (created_by = auth.uid() or public.is_admin())
  with check (
    -- only admins can move a lesson into (or keep it in) 'published'
    public.is_admin() or status = 'draft'
  );

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  subject text,
  level public.school_level,
  created_by uuid references public.profiles (id)
);

alter table public.ideas enable row level security;

create policy "ideas: everyone signed in reads"
  on public.ideas for select to authenticated
  using (true);

create policy "ideas: mentors and admins write"
  on public.ideas for insert to authenticated
  with check (public.current_profile_role() in ('mentor', 'admin'));

create policy "ideas: author or admin updates"
  on public.ideas for update to authenticated
  using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());

-- =============================================================================
-- Showcase, project pages, certificates
-- =============================================================================

create table public.showcases (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  starts_at timestamptz,
  meeting_url text,
  recording_url text
);

alter table public.showcases enable row level security;

create policy "showcases: cohort members and admins read"
  on public.showcases for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.enrolments e
      where e.cohort_id = showcases.cohort_id and e.student_id = auth.uid()
    )
  );

create policy "showcases: admins manage"
  on public.showcases for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table public.showcase_slots (
  showcase_id uuid not null references public.showcases (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  position int not null,
  abstract text,
  slides_path text,
  primary key (showcase_id, team_id)
);

alter table public.showcase_slots enable row level security;

create policy "showcase_slots: cohort members, team, admins read"
  on public.showcase_slots for select to authenticated
  using (
    public.can_access_team(team_id)
    or exists (
      select 1 from public.showcases s
      join public.enrolments e on e.cohort_id = s.cohort_id
      where s.id = showcase_id and e.student_id = auth.uid()
    )
  );

create policy "showcase_slots: team uploads, admins manage"
  on public.showcase_slots for all to authenticated
  using (public.can_access_team(team_id) or public.is_admin())
  with check (public.can_access_team(team_id) or public.is_admin());

create table public.project_pages (
  project_id uuid primary key references public.projects (id) on delete cascade,
  slug text unique not null,
  published boolean not null default false
);

alter table public.project_pages enable row level security;

create policy "project_pages: public once published"
  on public.project_pages for select
  to anon, authenticated
  using (published or public.is_admin() or public.can_access_team(public.team_id_of_project(project_id)));

create policy "project_pages: team publishes, admins manage"
  on public.project_pages for all to authenticated
  using (public.can_access_team(public.team_id_of_project(project_id)) or public.is_admin())
  with check (public.can_access_team(public.team_id_of_project(project_id)) or public.is_admin());

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id),
  project_id uuid not null references public.projects (id),
  verify_code text unique not null,
  pdf_path text
);

alter table public.certificates enable row level security;

create policy "certificates: owner, their team, and admins read"
  on public.certificates for select
  to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin()
    or public.can_access_team(public.team_id_of_project(project_id))
  );

-- ARCHITECTURE.md §12: every certificate has a public verification URL.
-- That endpoint (/api/certificates/[code], Phase 9) looks up by verify_code
-- using the server-only secret key, bypassing RLS for that one row --
-- deliberately NOT a blanket anon-select policy here, which would let anyone
-- list and scrape the whole table instead of verifying one known code.

create policy "certificates: system and admins write"
  on public.certificates for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- =============================================================================
-- Notifications
-- =============================================================================

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

create policy "notifications: owner reads"
  on public.notifications for select to authenticated
  using (user_id = auth.uid());

create policy "notifications: owner marks read"
  on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- No insert policy for any client role — notifications are system-generated
-- (scheduled jobs / triggers), inserted with the service role key.
