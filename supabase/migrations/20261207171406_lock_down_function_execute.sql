-- Who may call each database function, made explicit.
--
-- Postgres lets every role (PUBLIC) execute a new function, and Supabase's
-- default privileges add anon and authenticated on top, so every function
-- in public was callable over the API by signed-out visitors. Most should
-- not be. Three groups:
--
--   1. Trigger functions. Nobody calls these directly, and firing a trigger
--      does not check EXECUTE, so no API role needs them.
--   2. Signed-in only. RPCs the app calls for a signed-in user, and helpers
--      used only inside RLS policies that apply to `authenticated` (a policy
--      runs its functions as the querying role, so that role keeps EXECUTE).
--   3. Public on purpose, left alone: the public project, portfolio and
--      certificate pages, the parent consent link (get_public_project,
--      list_public_projects, get_public_portfolio, verify_certificate,
--      get_consent_request_summary, decide_parental_consent), and the three
--      helpers that the "project_pages: public once published" policy runs
--      for anon (is_admin, can_access_team, team_id_of_project).

-- 1. Trigger functions
revoke execute on function
  public.handle_new_user(),
  public.lock_mentor_status_for_self(),
  public.mark_question_answered(),
  public.lock_profile_date_of_birth(),
  public.set_updated_at()
from public, anon, authenticated;

-- 2. Signed-in only
revoke execute on function
  public.activate_adult_student(),
  public.log_audit_event(text, jsonb),
  public.current_profile_role(),
  public.is_team_member(uuid),
  public.is_team_mentor(uuid),
  public.team_id_of_check_in(uuid),
  public.team_id_of_milestone(uuid),
  public.can_access_project_path(text)
from public, anon;

grant execute on function
  public.activate_adult_student(),
  public.log_audit_event(text, jsonb),
  public.current_profile_role(),
  public.is_team_member(uuid),
  public.is_team_mentor(uuid),
  public.team_id_of_check_in(uuid),
  public.team_id_of_milestone(uuid),
  public.can_access_project_path(text)
to authenticated;

-- Functions added by later migrations: signed-in users and the service role
-- still get EXECUTE by default, signed-out visitors only when a migration
-- grants it on purpose (as the public-page functions above already do).
alter default privileges for role postgres in schema public revoke execute on functions from anon;
alter default privileges for role postgres revoke execute on functions from public;
