-- 018: Team studio (project files editable by project members) + "now building" status on profiles.
-- Adds new objects only; no existing rows or columns are changed.

-- 1) Project files for the team code studio
create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  path text not null,
  content text not null default '',
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_files_path_ok check (
    char_length(path) between 1 and 160
    and path ~ '^[A-Za-z0-9_.-]+(/[A-Za-z0-9_.-]+){0,5}$'
    and path !~ '(^|/)\.\.?(/|$)'
  ),
  constraint project_files_size_ok check (octet_length(content) <= 200000),
  constraint project_files_unique_path unique (project_id, path)
);
create index if not exists project_files_project_idx on public.project_files(project_id, path);

alter table public.project_files enable row level security;
revoke all on public.project_files from anon;
grant select, insert, update, delete on public.project_files to authenticated;

create policy project_files_member_select on public.project_files
  for select to authenticated using (public.is_project_member(project_id));
create policy project_files_member_insert on public.project_files
  for insert to authenticated with check (public.is_project_member(project_id) and created_by = (select auth.uid()));
create policy project_files_member_update on public.project_files
  for update to authenticated using (public.is_project_member(project_id)) with check (public.is_project_member(project_id));
create policy project_files_member_delete on public.project_files
  for delete to authenticated using (public.is_project_member(project_id));

create or replace function public.project_files_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.project_files f where f.project_id = new.project_id) >= 300 then
      raise exception 'File limit reached';
    end if;
    new.updated_by := auth.uid();
    new.created_at := now();
  else
    if new.project_id <> old.project_id or new.created_by is distinct from old.created_by then
      raise exception 'Not allowed';
    end if;
    new.created_at := old.created_at;
    new.updated_by := auth.uid();
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.project_files_guard() from public, anon, authenticated;

drop trigger if exists project_files_guard on public.project_files;
create trigger project_files_guard before insert or update on public.project_files
  for each row execute function public.project_files_guard();

alter publication supabase_realtime add table public.project_files;

-- 2) "Now building" status on profiles (short text, user sets their own)
alter table public.profiles add column if not exists status_text text;
alter table public.profiles add column if not exists status_at timestamptz;
alter table public.profiles drop constraint if exists profiles_status_text_ok;
alter table public.profiles add constraint profiles_status_text_ok check (status_text is null or char_length(status_text) between 1 and 80);
grant update (status_text, status_at) on public.profiles to authenticated;
