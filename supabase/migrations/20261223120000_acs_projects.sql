-- One Google Cloud project per store for AI Commerce Search (ACS), instead of every store sharing one.
-- Each row is one Google project: in stock (prepared, no store yet) or used by one store connection.
-- See Documentation/Scalability/ACS_PER_STORE_PROJECTS.md.
--
-- The life of a row: preparing -> ready (in stock) -> filling (a store's catalog is going in, while the
-- shared project still answers its shoppers) -> serving (the store searches here) -> wiping (the store
-- left and the project is being emptied) -> ready again. 'failed' is a preparation or wipe that needs a
-- person. A store with no filling or serving row keeps using the shared project during the move.
create table if not exists public.acs_projects (
  project_id text primary key,
  project_number text,
  connection_id uuid unique references public.store_connections(id) on delete set null,
  status text not null default 'preparing'
    check (status in ('preparing', 'ready', 'filling', 'serving', 'wiping', 'failed')),
  billing_account text,
  search_quota_requested integer,
  search_quota_granted integer,
  -- Each preparation step done, with when: {"created": "...", "billing": "...", ...}. A preparation that
  -- stopped half way resumes from the first step missing here.
  setup_steps jsonb not null default '{}'::jsonb,
  last_error text,
  -- The limit watcher's latest reading, shown in the admin panel.
  usage jsonb not null default '{}'::jsonb,
  usage_checked_at timestamptz,
  created_at timestamptz not null default now(),
  ready_at timestamptz,
  assigned_at timestamptz,
  serving_since timestamptz,
  released_at timestamptz,
  updated_at timestamptz not null default now(),
  -- A store's project is filling or serving; one being prepared or in stock belongs to no store.
  constraint acs_projects_store_matches_status check (
    case
      when status in ('filling', 'serving') then connection_id is not null
      when status in ('preparing', 'ready') then connection_id is null
      else true
    end
  )
);

comment on table public.acs_projects is
  'Google Cloud projects for AI Commerce Search, one per store, plus the prepared ones in stock. See Documentation/Scalability/ACS_PER_STORE_PROJECTS.md.';

create index if not exists acs_projects_status_idx on public.acs_projects (status, created_at);

alter table public.acs_projects enable row level security;
revoke all on table public.acs_projects from public, anon, authenticated;
grant select, insert, update, delete on table public.acs_projects to service_role;

-- Keeps updated_at, and sends a project whose store connection was deleted (the foreign key sets
-- connection_id to null) to be emptied before another store may have it.
create or replace function public.acs_projects_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.connection_id is null and old.connection_id is not null and new.status in ('filling', 'serving') then
    new.status := 'wiping';
    new.released_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists acs_projects_before_update on public.acs_projects;
create trigger acs_projects_before_update
before update on public.acs_projects
for each row execute function public.acs_projects_before_update();

-- Gives a store its project: the one it already has, or else the oldest ready one in stock, which turns
-- 'filling'. Null when the stock is empty. One call per store at a time, and ready projects are taken
-- with skip locked, so two stores asking at once never get the same project.
create or replace function public.acs_project_assign(p_connection_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project text;
begin
  perform pg_advisory_xact_lock(hashtext('acs_project_assign:' || p_connection_id::text));

  select project_id into v_project from public.acs_projects where connection_id = p_connection_id;
  if v_project is not null then
    return v_project;
  end if;

  select project_id into v_project
  from public.acs_projects
  where status = 'ready' and connection_id is null
  order by ready_at nulls last, created_at
  limit 1
  for update skip locked;

  if v_project is null then
    return null;
  end if;

  update public.acs_projects
  set connection_id = p_connection_id, status = 'filling', assigned_at = now()
  where project_id = v_project;
  return v_project;
end;
$$;

revoke all on function public.acs_project_assign(uuid) from public, anon, authenticated;
grant execute on function public.acs_project_assign(uuid) to service_role;
