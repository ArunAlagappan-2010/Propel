-- My projects: research papers, code and documents, with a version history
-- that says who saved what. Contribution percentages are worked out from it.
--
-- 1. files: one row per item (an uploaded file or a link), either code or a
--    document. What it contained moves to file_versions.
-- 2. file_versions: one row per save. The author and the time always come
--    from the session, and a saved version can't be edited or removed on its
--    own, so nobody can rewrite who did what.
-- 3. sources: a paper can carry its PDF, and records who added it.
-- 4. Links have to be web addresses: the pages show them as links.

-- 1 ---------------------------------------------------------------------------
create type public.file_kind as enum ('code', 'document');

alter table public.files
  add column kind public.file_kind not null default 'document',
  add column title text,
  add column url text,
  add column added_by uuid default auth.uid() references public.profiles (id) on delete set null,
  add column created_at timestamptz not null default now();

-- 2 ---------------------------------------------------------------------------
create table public.file_versions (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.files (id) on delete cascade,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  storage_path text,
  file_name text,
  size_bytes bigint,
  -- The readable text, for comparing versions. Null when there is none
  -- (images, data files).
  content_text text check (char_length(content_text) <= 300000),
  created_at timestamptz not null default now(),
  check (storage_path is not null or content_text is not null)
);

create index file_versions_file_id_idx on public.file_versions (file_id, created_at);
create index file_versions_author_id_idx on public.file_versions (author_id);
create index files_added_by_idx on public.files (added_by);

insert into public.file_versions (file_id, author_id, storage_path, file_name, created_at)
select id, null, storage_path, regexp_replace(split_part(storage_path, '/', 2), '^\d+-', ''), created_at
from public.files;

update public.files
set title = regexp_replace(split_part(storage_path, '/', 2), '^\d+-', '');

alter table public.files
  alter column title set not null,
  drop column storage_path,
  add constraint files_title_length check (char_length(title) between 1 and 300),
  add constraint files_url_is_web check (url is null or url ~* '^https?://');

create function public.team_id_of_file(p_file_id uuid)
returns uuid
language sql security definer stable set search_path = public
as $$
  select public.team_id_of_project(project_id) from public.files where id = p_file_id;
$$;
revoke execute on function public.team_id_of_file(uuid) from public, anon;
grant execute on function public.team_id_of_file(uuid) to authenticated;

drop policy if exists "files: team access" on public.files;
create policy "files: team reads" on public.files
  for select to authenticated
  using (public.can_access_team(public.team_id_of_project(project_id)));
create policy "files: team adds" on public.files
  for insert to authenticated
  with check (
    added_by = (select auth.uid())
    and public.can_access_team(public.team_id_of_project(project_id))
  );
-- Teammates can't delete each other's work; the mentor and admins can.
create policy "files: whoever added it, the mentor or an admin deletes" on public.files
  for delete to authenticated
  using (
    (added_by = (select auth.uid()) and public.can_access_team(public.team_id_of_project(project_id)))
    or public.is_team_mentor(public.team_id_of_project(project_id))
    or public.is_admin()
  );

alter table public.file_versions enable row level security;
create policy "file_versions: team reads" on public.file_versions
  for select to authenticated
  using (public.can_access_team(public.team_id_of_file(file_id)));
create policy "file_versions: team saves as themselves" on public.file_versions
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_access_team(public.team_id_of_file(file_id))
  );

-- No update or delete, and no choosing the author or the time.
revoke all on public.file_versions from anon, authenticated;
grant select on public.file_versions to authenticated;
grant insert (id, file_id, storage_path, file_name, size_bytes, content_text)
  on public.file_versions to authenticated;

revoke insert, update on public.files from anon, authenticated;
grant insert (id, project_id, kind, title, url) on public.files to authenticated;

-- 3 ---------------------------------------------------------------------------
alter table public.sources
  add column storage_path text,
  add column added_by uuid default auth.uid() references public.profiles (id) on delete set null,
  add column created_at timestamptz not null default now();

create index sources_added_by_idx on public.sources (added_by);

revoke insert, update on public.sources from anon, authenticated;
grant insert (id, project_id, url, title, authors, year, citation_apa, storage_path)
  on public.sources to authenticated;

-- 4 ---------------------------------------------------------------------------
alter table public.sources
  add constraint sources_url_is_web check (url is null or url ~* '^https?://');
