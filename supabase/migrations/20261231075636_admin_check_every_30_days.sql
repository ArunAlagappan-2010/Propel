-- The authenticator code is asked for once every 30 days in each browser,
-- not at every log-in. The 30 days always run from the last real code.
--
-- A browser that passed the check gets a random token (only its hash is kept
-- here). Logging in again with the password from that browser hands the token
-- back, which clears the new session until the 30 days are up. Any other
-- browser still needs a code.

create table public.admin_trusted_browsers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  token_hash bytea not null unique,
  checked_at timestamptz not null
);
create index admin_trusted_browsers_user_id_idx on public.admin_trusted_browsers (user_id);

create table public.admin_trusted_sessions (
  session_id uuid primary key,
  browser_id uuid not null references public.admin_trusted_browsers (id) on delete cascade
);
create index admin_trusted_sessions_browser_id_idx on public.admin_trusted_sessions (browser_id);

-- Nobody reads or writes these directly; only the functions below do.
alter table public.admin_trusted_browsers enable row level security;
alter table public.admin_trusted_sessions enable row level security;
revoke all on public.admin_trusted_browsers, public.admin_trusted_sessions from anon, authenticated;

-- When this session last passed an authenticator code. Null if it never did.
create function public.session_code_checked_at()
returns timestamptz
language sql stable set search_path = public
as $$
  select to_timestamp(max((m ->> 'timestamp')::bigint))
  from jsonb_array_elements(
    case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]'::jsonb end
  ) m
  where auth.jwt() ->> 'aal' = 'aal2'
    and jsonb_typeof(m) = 'object'
    and m ->> 'method' = 'totp';
$$;

create function public.admin_check_passed()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.session_code_checked_at() > now() - interval '30 days', false)
    or exists (
      select 1
      from public.admin_trusted_sessions s
      join public.admin_trusted_browsers b on b.id = s.browser_id
      where s.session_id = (auth.jwt() ->> 'session_id')::uuid
        and b.user_id = auth.uid()
        and b.checked_at > now() - interval '30 days'
    );
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.current_profile_role() = 'admin' and public.admin_check_passed();
$$;

-- Right after a code: returns the token for this browser to keep.
create function public.trust_admin_browser()
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_checked timestamptz := public.session_code_checked_at();
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if public.current_profile_role() is distinct from 'admin'
     or v_checked is null or v_checked <= now() - interval '30 days' then
    raise exception 'An authenticator code is needed first' using errcode = '42501';
  end if;
  delete from public.admin_trusted_browsers
  where user_id = auth.uid() and checked_at <= now() - interval '30 days';
  -- Dated from the code itself, so asking again never adds time.
  insert into public.admin_trusted_browsers (user_id, token_hash, checked_at)
  values (auth.uid(), sha256(convert_to(v_token, 'UTF8')), v_checked);
  return v_token;
end $$;

-- At a later log-in: clears this session if the browser is still trusted.
create function public.use_trusted_admin_browser(p_token text)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  v_browser uuid;
  v_session uuid := (auth.jwt() ->> 'session_id')::uuid;
begin
  if v_session is null or public.current_profile_role() is distinct from 'admin' then
    return false;
  end if;
  select id into v_browser from public.admin_trusted_browsers
  where token_hash = sha256(convert_to(p_token, 'UTF8'))
    and user_id = auth.uid()
    and checked_at > now() - interval '30 days';
  if v_browser is null then return false; end if;
  insert into public.admin_trusted_sessions (session_id, browser_id)
  values (v_session, v_browser)
  on conflict (session_id) do update set browser_id = excluded.browser_id;
  return true;
end $$;

revoke execute on function public.session_code_checked_at() from public, anon;
revoke execute on function public.trust_admin_browser() from public, anon;
revoke execute on function public.use_trusted_admin_browser(text) from public, anon;
grant execute on function public.session_code_checked_at() to authenticated;
grant execute on function public.trust_admin_browser() to authenticated;
grant execute on function public.use_trusted_admin_browser(text) to authenticated;
-- is_admin() is used in rules that visitors hit too, and runs as its owner.
revoke execute on function public.admin_check_passed() from public, anon;
grant execute on function public.admin_check_passed() to authenticated;
