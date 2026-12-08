-- Lets a signed-in student see the state of their OWN parental-consent
-- request (for /consent-pending and post-login routing). parental_consents
-- has no student select policy on purpose: a row-level policy would also
-- expose `token`, the parent's single-use approve/decline secret, and a
-- student holding it could approve their own account. This returns only the
-- non-secret columns, and only for auth.uid().
create function public.get_my_consent_request()
returns table (status public.consent_status, parent_email text, created_at timestamptz)
language sql security definer stable set search_path = public
as $$
  select pc.status, pc.parent_email, pc.created_at
  from public.parental_consents pc
  where pc.student_id = auth.uid();
$$;

revoke execute on function public.get_my_consent_request() from public, anon;
grant execute on function public.get_my_consent_request() to authenticated;
