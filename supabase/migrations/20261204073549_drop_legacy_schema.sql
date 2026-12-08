-- This Supabase project ("Propel", ap-south-1) already held a schema from an
-- earlier, superseded design: 1:1 mentor_bookings + session_scores
-- (gamification), posts/comments (a public feed), and conversations/messages
-- (private DMs). All three are explicitly ruled out by the current spec
-- (docs/ARCHITECTURE.md, docs/DESIGN.md — "no points... no public feed",
-- "no private one-to-one messages at all"). Every table was empty (0 rows,
-- 0 auth.users) when this was written, so this is a clean replacement, not
-- a data migration.

drop trigger if exists on_auth_user_created on auth.users;

drop table if exists
  public.comments,
  public.posts,
  public.community_categories,
  public.messages,
  public.conversation_participants,
  public.conversations,
  public.mentor_bookings,
  public.session_scores,
  public.final_results,
  public.project_milestones,
  public.project_members,
  public.projects,
  public.mentor_profile_categories,
  public.contact_submissions,
  public.profiles
cascade;

drop function if exists
  public.admin_conversation_stats,
  public.current_role,
  public.find_or_create_conversation,
  public.handle_new_project,
  public.handle_new_user,
  public.is_admin,
  public.is_conversation_participant,
  public.is_mentor_connected,
  public.is_project_member,
  public.rls_auto_enable
cascade;

drop type if exists public.booking_status cascade;
drop type if exists public.milestone_stage cascade;
drop type if exists public.user_role cascade;
