-- Supabase's database linter (security advisor) flags every SECURITY
-- DEFINER function in the public schema as directly callable via PostgREST
-- RPC, since Supabase's default privileges grant EXECUTE to anon/authenticated
-- on new functions. Most flagged functions here are *meant* to be callable
-- that way (is_admin(), can_access_team(), etc. are invoked from inside RLS
-- policies, which requires the querying role to hold EXECUTE on them).
--
-- expire_stale_consents() is the one real exception: it's a cron-only batch
-- job (Phase 6/10), not something any signed-in user should be able to
-- trigger directly over the API.
revoke execute on function public.expire_stale_consents() from public;
grant execute on function public.expire_stale_consents() to service_role;
