-- 012: Project collaboration, applications, profile skills/portfolio,
-- activity, assignments, and project chat.
-- Run after schema.sql and 002-011 in numeric order. This migration is a
-- draft for manual review; it has not been executed against Supabase.

alter table public.profiles
  add column if not exists skills text[] not null default '{}',
  add column if not exists collaboration_open boolean not null default false,
  add column if not exists portfolio_links text[] not null default '{}';

alter table public.projects
  add column if not exists open_to_collaborators boolean not null default false,
  add column if not exists seeking_roles text[] not null default '{}',
  add column if not exists collaboration_skills text[] not null default '{}',
  add column if not exists time_commitment text,
  add column if not exists revenue_share_note text not null default '',
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.valid_project_tags(p_tags text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select cardinality(coalesce(p_tags, '{}')) <= 20
    and not exists (
      select 1
      from unnest(coalesce(p_tags, '{}')) as items(tag)
      where tag is null
         or tag <> btrim(tag)
         or char_length(tag) not between 1 and 50
    );
$$;
revoke all on function public.valid_project_tags(text[]) from public, anon, authenticated;
grant execute on function public.valid_project_tags(text[]) to authenticated;

create or replace function public.valid_portfolio_links(p_links text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select cardinality(coalesce(p_links, '{}')) <= 10
    and not exists (
      select 1
      from unnest(coalesce(p_links, '{}')) as links(link)
      where link is null
         or char_length(link) not between 9 and 2048
         or link !~* '^https://[[:alnum:]][^[:space:]]*$'
    );
$$;
revoke all on function public.valid_portfolio_links(text[]) from public, anon, authenticated;
grant execute on function public.valid_portfolio_links(text[]) to authenticated;

alter table public.profiles
  drop constraint if exists profiles_collaboration_skills_check,
  drop constraint if exists profiles_portfolio_links_check;
alter table public.profiles
  add constraint profiles_collaboration_skills_check
    check (public.valid_project_tags(skills)),
  add constraint profiles_portfolio_links_check
    check (public.valid_portfolio_links(portfolio_links));

alter table public.projects
  drop constraint if exists projects_seeking_roles_check,
  drop constraint if exists projects_collaboration_skills_check,
  drop constraint if exists projects_time_commitment_check,
  drop constraint if exists projects_revenue_share_note_check;
alter table public.projects
  add constraint projects_seeking_roles_check
    check (
      cardinality(seeking_roles) <= 10
      and seeking_roles <@ array['frontend','backend','design','marketing','product','other']::text[]
    ),
  add constraint projects_collaboration_skills_check
    check (public.valid_project_tags(collaboration_skills)),
  add constraint projects_time_commitment_check
    check (time_commitment is null or time_commitment in ('1-5','5-10','10+')),
  add constraint projects_revenue_share_note_check
    check (char_length(revenue_share_note) <= 1000);

create or replace function public.update_creator_profile(
  p_display_name text,
  p_bio text,
  p_skills text[],
  p_collaboration_open boolean,
  p_portfolio_links text[]
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if char_length(coalesce(p_display_name, '')) > 60
     or char_length(coalesce(p_bio, '')) > 300
     or not public.valid_project_tags(p_skills)
     or not public.valid_portfolio_links(p_portfolio_links) then
    raise exception 'Invalid profile data' using errcode = '22023';
  end if;
  update public.profiles
  set display_name = nullif(trim(coalesce(p_display_name, '')), ''),
      bio = trim(coalesce(p_bio, '')),
      skills = coalesce(p_skills, '{}'),
      collaboration_open = coalesce(p_collaboration_open, false),
      portfolio_links = coalesce(p_portfolio_links, '{}')
  where id = auth.uid();
  return found;
end;
$$;

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner','editor','viewer')),
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create unique index if not exists project_members_single_owner_idx
  on public.project_members (project_id)
  where role = 'owner';
create index if not exists project_members_user_created_idx
  on public.project_members (user_id, created_at desc);

create table if not exists public.project_applications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  desired_role text not null check (desired_role in ('frontend','backend','design','marketing','product','other')),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, applicant_id)
);
create index if not exists project_applications_owner_queue_idx
  on public.project_applications (project_id, status, created_at desc);

create table if not exists public.project_activity (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (
    action in (
      'task_added','task_updated','task_removed','task_assigned',
      'notes_updated','member_joined','member_removed','message_sent'
    )
  ),
  details text not null default '' check (char_length(details) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists project_activity_project_created_idx
  on public.project_activity (project_id, created_at desc);

create table if not exists public.project_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists project_messages_project_created_idx
  on public.project_messages (project_id, created_at desc);
create index if not exists projects_collaboration_discovery_idx
  on public.projects (updated_at desc)
  where open_to_collaborators and status = 'active';

create or replace function public.list_open_collaboration_projects(
  p_role text default null,
  p_skill text default null,
  p_time_commitment text default null,
  p_limit integer default 21,
  p_offset integer default 0
) returns table (
  id uuid,
  title text,
  owner_id uuid,
  seeking_roles text[],
  collaboration_skills text[],
  time_commitment text,
  revenue_share_note text,
  updated_at timestamptz,
  owner_username text,
  owner_display_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if (p_role is not null and p_role not in ('frontend','backend','design','marketing','product','other'))
     or (p_skill is not null and char_length(p_skill) not between 1 and 50)
     or (p_time_commitment is not null and p_time_commitment not in ('1-5','5-10','10+'))
     or p_limit not between 1 and 21
     or p_offset not between 0 and 2000 then
    raise exception 'Invalid collaboration directory filters' using errcode = '22023';
  end if;
  return query
  select p.id, p.title, p.owner_id, p.seeking_roles, p.collaboration_skills,
         p.time_commitment, p.revenue_share_note, p.updated_at,
         owner_profile.username, owner_profile.display_name
  from public.projects p
  join public.profiles owner_profile on owner_profile.id = p.owner_id
  where p.open_to_collaborators
    and p.status = 'active'
    and (p_role is null or p_role = any(p.seeking_roles))
    and (p_skill is null or p_skill = any(p.collaboration_skills))
    and (p_time_commitment is null or p.time_commitment = p_time_commitment)
  order by p.updated_at desc
  limit p_limit offset p_offset;
end;
$$;

create or replace function public.get_open_project_details(p_project_id uuid)
returns table (
  id uuid,
  owner_id uuid,
  title text,
  status text,
  open_to_collaborators boolean,
  seeking_roles text[],
  collaboration_skills text[],
  time_commitment text,
  revenue_share_note text,
  created_at timestamptz,
  updated_at timestamptz,
  owner_username text,
  owner_display_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.owner_id, p.title, p.status, p.open_to_collaborators,
         p.seeking_roles, p.collaboration_skills, p.time_commitment,
         p.revenue_share_note, p.created_at, p.updated_at,
         owner_profile.username, owner_profile.display_name
  from public.projects p
  join public.profiles owner_profile on owner_profile.id = p.owner_id
  where p.id = p_project_id
    and p.open_to_collaborators
    and p.status = 'active';
$$;

create or replace function public.is_project_member(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and (
        p.owner_id = auth.uid()
        or exists (
          select 1 from public.project_members pm
          where pm.project_id = p.id and pm.user_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.can_edit_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and (
        p.owner_id = auth.uid()
        or exists (
          select 1 from public.project_members pm
          where pm.project_id = p.id
            and pm.user_id = auth.uid()
            and pm.role in ('owner','editor')
        )
      )
  );
$$;

create or replace function public.owns_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.owner_id = auth.uid()
  );
$$;

create or replace function public.create_project_owner_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (project_id, user_id) do update set role = 'owner';
  return new;
end;
$$;

drop trigger if exists projects_add_owner_member on public.projects;
create trigger projects_add_owner_member
after insert on public.projects
for each row execute function public.create_project_owner_member();

insert into public.project_members (project_id, user_id, role)
select p.id, p.owner_id, 'owner'
from public.projects p
on conflict (project_id, user_id) do update set role = 'owner';

create or replace function public.touch_project_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists projects_touch_updated_at on public.projects;
create trigger projects_touch_updated_at
before update on public.projects
for each row execute function public.touch_project_updated_at();

create or replace function public.update_project_collaboration_settings(
  p_project_id uuid,
  p_open boolean,
  p_roles text[],
  p_skills text[],
  p_time_commitment text,
  p_revenue_share_note text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.owns_project(p_project_id) then
    raise exception 'Project owner required' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_roles), 0) > 10
     or exists (
       select 1 from unnest(coalesce(p_roles, '{}')) as roles(role)
       where role is null or role not in ('frontend','backend','design','marketing','product','other')
     )
     or not public.valid_project_tags(p_skills)
     or (p_open and coalesce(cardinality(p_roles), 0) = 0)
     or (p_time_commitment is not null and p_time_commitment not in ('1-5','5-10','10+'))
     or char_length(coalesce(p_revenue_share_note, '')) > 1000 then
    raise exception 'Invalid collaboration settings' using errcode = '22023';
  end if;
  update public.projects
  set open_to_collaborators = p_open,
      seeking_roles = coalesce(p_roles, '{}'),
      collaboration_skills = coalesce(p_skills, '{}'),
      time_commitment = p_time_commitment,
      revenue_share_note = trim(coalesce(p_revenue_share_note, ''))
  where id = p_project_id;
  return found;
end;
$$;

create or replace function public.set_project_status(
  p_project_id uuid,
  p_status text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.owns_project(p_project_id) then
    raise exception 'Project owner required' using errcode = '42501';
  end if;
  if p_status not in ('active','done') then
    raise exception 'Invalid project status' using errcode = '22023';
  end if;
  update public.projects set status = p_status where id = p_project_id;
  return found;
end;
$$;

create or replace function public.save_project_notes(
  p_project_id uuid,
  p_notes text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.can_edit_project(p_project_id) then
    raise exception 'Project editor required' using errcode = '42501';
  end if;
  if char_length(coalesce(p_notes, '')) > 10000 then
    raise exception 'Project notes are too long' using errcode = '22023';
  end if;
  update public.projects set notes = coalesce(p_notes, '') where id = p_project_id;
  insert into public.project_activity (project_id, actor_id, action)
  values (p_project_id, auth.uid(), 'notes_updated');
  return found;
end;
$$;

create or replace function public.modify_project_task(
  p_project_id uuid,
  p_action text,
  p_task_id uuid default null,
  p_text text default null,
  p_assignee_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tasks jsonb;
  v_result jsonb := '[]'::jsonb;
  v_task jsonb;
  v_task_id uuid := p_task_id;
  v_found boolean := false;
  v_details text := '';
  v_activity text;
begin
  if auth.uid() is null or not public.can_edit_project(p_project_id) then
    raise exception 'Project editor required' using errcode = '42501';
  end if;
  select coalesce(tasks, '[]'::jsonb) into v_tasks
  from public.projects where id = p_project_id for update;
  if not found then
    raise exception 'Project not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(v_tasks) <> 'array' then
    raise exception 'Invalid project tasks' using errcode = '22023';
  end if;

  if p_action = 'add' then
    if char_length(trim(coalesce(p_text, ''))) not between 1 and 300
       or jsonb_array_length(v_tasks) >= 100 then
      raise exception 'Invalid task' using errcode = '22023';
    end if;
    v_task_id := gen_random_uuid();
    v_details := trim(p_text);
    v_result := v_tasks || jsonb_build_array(jsonb_build_object(
      'id', v_task_id, 'text', v_details, 'done', false, 'assignee_id', null
    ));
    v_activity := 'task_added';
  else
    if p_action not in ('toggle','remove','assign') or p_task_id is null then
      raise exception 'Invalid task action' using errcode = '22023';
    end if;
    if p_action = 'assign' and p_assignee_id is not null and not exists (
      select 1 from public.project_members pm
      where pm.project_id = p_project_id and pm.user_id = p_assignee_id
    ) then
      raise exception 'Assignee must be a project member' using errcode = '22023';
    end if;
    for v_task in select value from jsonb_array_elements(v_tasks)
    loop
      if v_task->>'id' = p_task_id::text then
        v_found := true;
        v_details := left(coalesce(v_task->>'text', ''), 500);
        if p_action = 'toggle' then
          v_task := jsonb_set(v_task, '{done}', to_jsonb(not coalesce(v_task->>'done' = 'true', false)), true);
          v_activity := 'task_updated';
        elsif p_action = 'assign' then
          v_task := jsonb_set(v_task, '{assignee_id}', coalesce(to_jsonb(p_assignee_id::text), 'null'::jsonb), true);
          v_activity := 'task_assigned';
        elsif p_action = 'remove' then
          v_activity := 'task_removed';
          continue;
        end if;
      end if;
      v_result := v_result || jsonb_build_array(v_task);
    end loop;
    if not v_found then
      raise exception 'Task not found' using errcode = 'P0002';
    end if;
  end if;

  update public.projects set tasks = v_result where id = p_project_id;
  insert into public.project_activity (project_id, actor_id, action, details)
  values (p_project_id, auth.uid(), v_activity, v_details);
  return v_task_id;
end;
$$;

create or replace function public.create_project_application(
  p_project_id uuid,
  p_desired_role text,
  p_message text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_project_title text;
  v_application_id uuid;
  v_username text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_message, ''))) not between 10 and 2000
     or p_desired_role not in ('frontend','backend','design','marketing','product','other') then
    raise exception 'Invalid application' using errcode = '22023';
  end if;
  select p.owner_id, p.title into v_owner_id, v_project_title
  from public.projects p
  where p.id = p_project_id
    and p.open_to_collaborators
    and p.status = 'active'
    and p_desired_role = any(p.seeking_roles);
  if not found then
    raise exception 'Project is not accepting applications for this role' using errcode = '22023';
  end if;
  if v_owner_id = auth.uid() or exists (
    select 1 from public.project_members pm
    where pm.project_id = p_project_id and pm.user_id = auth.uid()
  ) then
    raise exception 'Project owner or member cannot apply' using errcode = '42501';
  end if;
  insert into public.project_applications (project_id, applicant_id, desired_role, message)
  values (p_project_id, auth.uid(), p_desired_role, trim(p_message))
  returning id into v_application_id;

  select username into v_username from public.profiles where id = auth.uid();
  insert into public.notifications (user_id, actor_id, type, title, body, link)
  values (
    v_owner_id, auth.uid(), 'project_application',
    'project_application_received',
    '@' || coalesce(v_username, 'member') || ' · ' || v_project_title,
    '/projeler/' || p_project_id::text
  );
  return v_application_id;
end;
$$;

create or replace function public.respond_project_application(
  p_application_id uuid,
  p_decision text,
  p_member_role text default null
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_application public.project_applications%rowtype;
  v_owner_id uuid;
  v_project_title text;
begin
  if auth.uid() is null or p_decision not in ('accepted','rejected') then
    raise exception 'Invalid application decision' using errcode = '22023';
  end if;
  select a.* into v_application
  from public.project_applications a
  join public.projects p on p.id = a.project_id
  where a.id = p_application_id
    and p.owner_id = auth.uid()
    and a.status = 'pending'
  for update of a;
  if not found then
    raise exception 'Pending application not found' using errcode = 'P0002';
  end if;
  if p_decision = 'accepted' and p_member_role not in ('editor','viewer') then
    raise exception 'Invalid project member role' using errcode = '22023';
  end if;
  if p_decision = 'accepted' then
    insert into public.project_members (project_id, user_id, role)
    values (v_application.project_id, v_application.applicant_id, p_member_role)
    on conflict (project_id, user_id) do update set role = excluded.role;
    insert into public.project_activity (project_id, actor_id, action, details)
    select v_application.project_id, auth.uid(), 'member_joined', left(p.username, 24)
    from public.profiles p where p.id = v_application.applicant_id;
  end if;
  update public.project_applications
  set status = p_decision, updated_at = now()
  where id = p_application_id;
  select p.owner_id, p.title into v_owner_id, v_project_title
  from public.projects p where p.id = v_application.project_id;
  insert into public.notifications (user_id, actor_id, type, title, body, link)
  values (
    v_application.applicant_id, auth.uid(),
    case when p_decision = 'accepted' then 'project_application_accepted' else 'project_application_rejected' end,
    case when p_decision = 'accepted' then 'project_application_accepted' else 'project_application_rejected' end,
    v_project_title,
    '/projeler/' || v_application.project_id::text
  );
  return true;
end;
$$;

create or replace function public.remove_project_member(
  p_project_id uuid,
  p_user_id uuid
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  if auth.uid() is null or not public.owns_project(p_project_id) then
    raise exception 'Project owner required' using errcode = '42501';
  end if;
  delete from public.project_members pm
  where pm.project_id = p_project_id
    and pm.user_id = p_user_id
    and pm.role <> 'owner';
  get diagnostics v_deleted = row_count;
  if v_deleted = 1 then
    insert into public.project_activity (project_id, actor_id, action)
    values (p_project_id, auth.uid(), 'member_removed');
  end if;
  return v_deleted = 1;
end;
$$;

create or replace function public.record_project_message_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.project_activity (project_id, actor_id, action)
  values (new.project_id, new.author_id, 'message_sent');
  return new;
end;
$$;
drop trigger if exists project_message_activity on public.project_messages;
create trigger project_message_activity
after insert on public.project_messages
for each row execute function public.record_project_message_activity();

revoke all on function public.is_project_member(uuid) from public, anon, authenticated;
revoke all on function public.can_edit_project(uuid) from public, anon, authenticated;
revoke all on function public.owns_project(uuid) from public, anon, authenticated;
revoke all on function public.update_creator_profile(text, text, text[], boolean, text[]) from public, anon, authenticated;
revoke all on function public.create_project_owner_member() from public, anon, authenticated;
revoke all on function public.touch_project_updated_at() from public, anon, authenticated;
revoke all on function public.update_project_collaboration_settings(uuid, boolean, text[], text[], text, text) from public, anon, authenticated;
revoke all on function public.set_project_status(uuid, text) from public, anon, authenticated;
revoke all on function public.save_project_notes(uuid, text) from public, anon, authenticated;
revoke all on function public.modify_project_task(uuid, text, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.create_project_application(uuid, text, text) from public, anon, authenticated;
revoke all on function public.respond_project_application(uuid, text, text) from public, anon, authenticated;
revoke all on function public.remove_project_member(uuid, uuid) from public, anon, authenticated;
revoke all on function public.record_project_message_activity() from public, anon, authenticated;
revoke all on function public.list_open_collaboration_projects(text, text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.get_open_project_details(uuid) from public, anon, authenticated;
grant execute on function public.is_project_member(uuid) to authenticated;
grant execute on function public.can_edit_project(uuid) to authenticated;
grant execute on function public.owns_project(uuid) to authenticated;
grant execute on function public.update_creator_profile(text, text, text[], boolean, text[]) to authenticated;
grant execute on function public.update_project_collaboration_settings(uuid, boolean, text[], text[], text, text) to authenticated;
grant execute on function public.set_project_status(uuid, text) to authenticated;
grant execute on function public.save_project_notes(uuid, text) to authenticated;
grant execute on function public.modify_project_task(uuid, text, uuid, text, uuid) to authenticated;
grant execute on function public.create_project_application(uuid, text, text) to authenticated;
grant execute on function public.respond_project_application(uuid, text, text) to authenticated;
grant execute on function public.remove_project_member(uuid, uuid) to authenticated;
grant execute on function public.list_open_collaboration_projects(text, text, text, integer, integer) to anon, authenticated;
grant execute on function public.get_open_project_details(uuid) to anon, authenticated;

alter table public.project_members enable row level security;
alter table public.project_applications enable row level security;
alter table public.project_activity enable row level security;
alter table public.project_messages enable row level security;

drop policy if exists projects_owner_or_member_read on public.projects;
drop policy if exists "projem" on public.projects;
drop policy if exists projects_collaboration_discovery on public.projects;
create policy projects_owner_or_member_read on public.projects
  for select to authenticated using (public.is_project_member(id));
drop policy if exists projects_owner_insert on public.projects;
drop policy if exists projects_insert_member_owned on public.projects;
create policy projects_owner_insert on public.projects
  for insert to authenticated with check (auth.uid() = owner_id);
drop policy if exists projects_editor_update on public.projects;
create policy projects_editor_update on public.projects
  for update to authenticated
  using (public.can_edit_project(id))
  with check (public.can_edit_project(id));

drop policy if exists project_members_read_by_members on public.project_members;
create policy project_members_read_by_members on public.project_members
  for select to authenticated using (public.is_project_member(project_id));

drop policy if exists project_applications_participant_read on public.project_applications;
create policy project_applications_participant_read on public.project_applications
  for select to authenticated
  using (applicant_id = auth.uid() or public.owns_project(project_id));

drop policy if exists project_activity_member_read on public.project_activity;
create policy project_activity_member_read on public.project_activity
  for select to authenticated using (public.is_project_member(project_id));

drop policy if exists project_messages_member_read on public.project_messages;
create policy project_messages_member_read on public.project_messages
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists project_messages_member_insert on public.project_messages;
create policy project_messages_member_insert on public.project_messages
  for insert to authenticated
  with check (author_id = auth.uid() and public.is_project_member(project_id));

revoke all on public.projects from public, anon, authenticated;
grant select (
  id, idea_id, owner_id, title, notes, tasks, status, created_at,
  open_to_collaborators, seeking_roles, collaboration_skills,
  time_commitment, revenue_share_note, updated_at
) on public.projects to authenticated;
grant insert (idea_id, owner_id, title) on public.projects to authenticated;

revoke all on public.project_members from public, anon, authenticated;
grant select (project_id, user_id, role, created_at) on public.project_members to authenticated;

revoke all on public.project_applications from public, anon, authenticated;
grant select (id, project_id, applicant_id, desired_role, message, status, created_at, updated_at)
  on public.project_applications to authenticated;

revoke all on public.project_activity from public, anon, authenticated;
grant select (id, project_id, actor_id, action, details, created_at)
  on public.project_activity to authenticated;

revoke all on public.project_messages from public, anon, authenticated;
grant select (id, project_id, author_id, body, created_at) on public.project_messages to authenticated;
grant insert (project_id, author_id, body) on public.project_messages to authenticated;

grant select (skills, collaboration_open, portfolio_links) on public.profiles to anon, authenticated;
grant update (display_name, bio) on public.profiles to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'project_messages'
     ) then
    alter publication supabase_realtime add table public.project_messages;
  end if;
end
$$;

notify pgrst, 'reload schema';
