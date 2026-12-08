-- Lets the public /consent/[token] page confirm which student the request
-- is for, without exposing the parent_email or any other row of
-- parental_consents (which has no anon/authenticated select policy).
create function public.get_consent_request_summary(p_token uuid)
returns table (student_display_name text, status public.consent_status)
language sql security definer stable set search_path = public
as $$
  select p.display_name, pc.status
  from public.parental_consents pc
  join public.profiles p on p.id = pc.student_id
  where pc.token = p_token;
$$;

grant execute on function public.get_consent_request_summary(uuid) to anon, authenticated;
