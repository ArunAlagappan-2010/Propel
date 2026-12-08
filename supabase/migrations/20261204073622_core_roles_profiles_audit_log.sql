-- Propel — core foundation: roles, profiles, audit log.
-- See docs/ARCHITECTURE.md §2 (roles), §15 (data model + RLS rules).
-- Every permission is enforced here, not just in the UI (Propel Claude Code
-- Prompt.md §5).

-- =============================================================================
-- Enums
-- =============================================================================

create type public.propel_role as enum ('student', 'mentor', 'admin');

create type public.profile_status as enum ('active', 'consent_pending', 'suspended');

-- =============================================================================
-- profiles
-- One row per auth.users row. Created automatically by handle_new_user()
-- below — never inserted directly by clients.
-- =============================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  display_name text not null,
  role public.propel_role not null default 'student',
  date_of_birth date,
  status public.profile_status not null default 'consent_pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'One row per user across all three roles. date_of_birth is locked after signup -- see lock_profile_date_of_birth().';

alter table public.profiles enable row level security;

-- updated_at bookkeeping -------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- date_of_birth is collected once at signup and never editable afterwards
-- (ARCHITECTURE.md §15: "DOB locked after signup"). RLS is row-level, not
-- column-level, so this is enforced with a trigger instead of a policy.

create function public.lock_profile_date_of_birth()
returns trigger
language plpgsql
as $$
begin
  if old.date_of_birth is not null and new.date_of_birth is distinct from old.date_of_birth then
    raise exception 'date_of_birth cannot be changed after signup';
  end if;
  return new;
end;
$$;

create trigger profiles_lock_date_of_birth
  before update on public.profiles
  for each row
  execute function public.lock_profile_date_of_birth();

-- role helper -------------------------------------------------------------
-- SECURITY DEFINER + stable so policies can call this without recursing back
-- into the profiles RLS they're themselves defining.

create function public.current_profile_role()
returns public.propel_role
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

create function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.current_profile_role() = 'admin';
$$;

-- policies ------------------------------------------------------------------

create policy "profiles: a user reads their own row"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy "profiles: admins read every row"
  on public.profiles for select
  to authenticated
  using (public.is_admin());

create policy "profiles: a user updates their own row"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "profiles: admins update any row"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- No insert/delete policies for any client role: profiles are created only
-- by handle_new_user() below (SECURITY DEFINER, bypasses RLS as the table
-- owner) and are never deleted directly — removing a user removes their
-- auth.users row, which cascades here.

-- auth.users -> profiles ----------------------------------------------------
-- Populated from the metadata passed to supabase.auth.signUp() in the
-- signup flow (Phase 2, ARCHITECTURE.md §5). Status always starts as
-- 'consent_pending' here; the signup flow is what moves 18+ or
-- consent-approved accounts to 'active' — this trigger never assumes a user
-- is old enough to skip that check.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role, date_of_birth)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data ->> 'role')::public.propel_role, 'student'),
    (new.raw_user_meta_data ->> 'date_of_birth')::date
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- =============================================================================
-- audit_log
-- Append-only. Admin actions only, per ARCHITECTURE.md §15: "system only,
-- never edited". Written exclusively through log_audit_event() below.
-- =============================================================================

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.audit_log is
  'Append-only. Insert via log_audit_event() only -- no update/delete policy exists for any role, including admins.';

alter table public.audit_log enable row level security;

create policy "audit_log: admins read every row"
  on public.audit_log for select
  to authenticated
  using (public.is_admin());

-- No insert/update/delete policy for any client role — see log_audit_event().

create function public.log_audit_event(p_action text, p_detail jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log (actor_id, action, detail)
  values (auth.uid(), p_action, p_detail);
end;
$$;

grant execute on function public.log_audit_event(text, jsonb) to authenticated;
