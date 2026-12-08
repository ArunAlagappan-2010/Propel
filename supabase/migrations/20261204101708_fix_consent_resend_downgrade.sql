-- Bug: request_parental_consent() (also behind the "Resend the email" button)
-- always set profiles.status = 'consent_pending'. After a parent approved,
-- one resend pushed the student back to consent_pending while their consent
-- row stayed 'approved' -- and decide_parental_consent() only accepts
-- 'pending' rows, so the approval link could never be used again. The
-- student was stuck for good. The same line could also push an 18+ (active)
-- or a suspended student back to consent_pending.
--
-- Now: an approved request is never re-opened (returns null; the app moves
-- the student on), and the function never touches profiles.status at all --
-- handle_new_user() already starts every student at consent_pending, and
-- only decide_parental_consent() / activate_adult_student() move them on.
-- Changing the parent email issues a fresh token, so a link already sent to
-- a mistyped address stops working.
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

  insert into public.parental_consents (student_id, parent_email)
  values (auth.uid(), p_parent_email)
  on conflict (student_id) do update
    set parent_email = excluded.parent_email,
        status = 'pending',
        token = case
          when public.parental_consents.parent_email is distinct from excluded.parent_email
            then gen_random_uuid()
          else public.parental_consents.token
        end
  returning token into v_token;

  return v_token;
end;
$$;

revoke execute on function public.request_parental_consent(text) from public, anon;
grant execute on function public.request_parental_consent(text) to authenticated;

-- Repair students stranded by the bug: parent approved, profile still pending.
update public.profiles p
set status = 'active'
where p.status = 'consent_pending'
  and exists (
    select 1 from public.parental_consents pc
    where pc.student_id = p.id and pc.status = 'approved'
  );
