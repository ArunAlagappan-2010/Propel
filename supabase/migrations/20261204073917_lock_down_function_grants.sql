-- First attempt at taking expire_stale_consents() off the public API. It only
-- revoked the explicit anon/authenticated grants, which leaves the default
-- PUBLIC grant (and every role inherits PUBLIC), so it changed nothing.
-- Superseded by lock_down_function_grants_v2; kept because the database's
-- migration history records it.
revoke execute on function public.expire_stale_consents() from anon, authenticated;
