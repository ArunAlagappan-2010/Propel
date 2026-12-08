-- Performance advisor: every FK column used by an RLS policy or join should
-- be indexed, or Postgres falls back to a sequential scan as these tables
-- grow (team-scoped lookups are the hottest path in this app).
create index if not exists answers_mentor_id_idx on public.answers (mentor_id);
create index if not exists answers_question_id_idx on public.answers (question_id);
create index if not exists audit_log_actor_id_idx on public.audit_log (actor_id);
create index if not exists certificates_project_id_idx on public.certificates (project_id);
create index if not exists certificates_student_id_idx on public.certificates (student_id);
create index if not exists chat_messages_author_id_idx on public.chat_messages (author_id);
create index if not exists chat_messages_team_id_idx on public.chat_messages (team_id);
create index if not exists check_ins_team_id_idx on public.check_ins (team_id);
create index if not exists enrolments_student_id_idx on public.enrolments (student_id);
create index if not exists files_project_id_idx on public.files (project_id);
create index if not exists ideas_created_by_idx on public.ideas (created_by);
create index if not exists lessons_created_by_idx on public.lessons (created_by);
create index if not exists notifications_user_id_idx on public.notifications (user_id);
create index if not exists office_hours_cohort_id_idx on public.office_hours (cohort_id);
create index if not exists office_hours_mentor_id_idx on public.office_hours (mentor_id);
create index if not exists progress_updates_check_in_id_idx on public.progress_updates (check_in_id);
create index if not exists progress_updates_student_id_idx on public.progress_updates (student_id);
create index if not exists questions_student_id_idx on public.questions (student_id);
create index if not exists questions_team_id_idx on public.questions (team_id);
create index if not exists reports_reporter_id_idx on public.reports (reporter_id);
create index if not exists reviews_mentor_id_idx on public.reviews (mentor_id);
create index if not exists reviews_milestone_id_idx on public.reviews (milestone_id);
create index if not exists showcase_slots_team_id_idx on public.showcase_slots (team_id);
create index if not exists showcases_cohort_id_idx on public.showcases (cohort_id);
create index if not exists sources_project_id_idx on public.sources (project_id);
create index if not exists tasks_milestone_id_idx on public.tasks (milestone_id);
create index if not exists tasks_owner_id_idx on public.tasks (owner_id);
create index if not exists team_members_student_id_idx on public.team_members (student_id);
create index if not exists team_mentors_mentor_id_idx on public.team_mentors (mentor_id);
create index if not exists team_suggestions_cohort_id_idx on public.team_suggestions (cohort_id);
create index if not exists teams_cohort_id_idx on public.teams (cohort_id);
