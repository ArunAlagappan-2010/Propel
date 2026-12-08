-- Admins send "your team is ready" and similar notices when they confirm teams.
drop policy if exists "notifications: admins send" on public.notifications;
create policy "notifications: admins send" on public.notifications
for insert to authenticated with check (public.is_admin());

-- Team chat is live: stream chat_messages inserts over Supabase Realtime.
-- RLS still applies to every subscriber, so only people with team access
-- receive a team's messages.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;
