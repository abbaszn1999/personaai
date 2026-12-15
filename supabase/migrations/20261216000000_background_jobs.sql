-- Background jobs that run on their own machine (Render Workflows) instead of inside the web servers.
--
-- Every web server looks for due work, and Render has no per-job limit of its own, so the database
-- decides who runs what: one row per job at work, held by a lease its machine keeps renewing. A
-- machine that dies stops renewing and the job is free again within minutes.
create table if not exists public.background_jobs (
  key text primary key,
  kind text not null,
  lane text not null,
  token uuid not null,
  -- 'active' is starting or running and counts against the limits; 'cooldown' failed a moment ago and
  -- only keeps the same job from being started again in a tight loop.
  state text not null default 'active' check (state in ('active', 'cooldown')),
  attempts integer not null default 0,
  lease_until timestamptz not null,
  created_at timestamptz not null default now()
);

comment on table public.background_jobs is
  'Background jobs starting or running on their own machine, one leased row each. See src/lib/jobs.';

alter table public.background_jobs enable row level security;
revoke all on table public.background_jobs from public, anon, authenticated;
grant select on table public.background_jobs to service_role;

-- True when this caller may start the job: nobody holds it, and its kind and lane have room. Claims are
-- taken one at a time, or two servers counting at once would both see the last free place.
create or replace function public.claim_background_job(
  p_key text,
  p_kind text,
  p_lane text,
  p_token uuid,
  p_lease_seconds integer,
  p_kind_limit integer,
  p_lane_limit integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('public.background_jobs'));
  delete from public.background_jobs where lease_until < clock_timestamp();

  if exists (select 1 from public.background_jobs where key = p_key)
    or (select count(*) from public.background_jobs where state = 'active' and kind = p_kind) >= p_kind_limit
    or (select count(*) from public.background_jobs where state = 'active' and lane = p_lane) >= p_lane_limit
  then
    return false;
  end if;

  insert into public.background_jobs (key, kind, lane, token, lease_until)
  values (p_key, p_kind, p_lane, p_token, clock_timestamp() + make_interval(secs => p_lease_seconds));
  return true;
end;
$$;

-- The machine reporting for work. Returns which attempt this is, or 0 when the job is no longer its to
-- run (it took too long to start and the job was given to another).
create or replace function public.begin_background_job(p_key text, p_token uuid, p_lease_seconds integer)
returns integer
language sql
security definer
set search_path = public
as $$
  with held as (
    update public.background_jobs
    set attempts = attempts + 1,
        lease_until = clock_timestamp() + make_interval(secs => p_lease_seconds)
    where key = p_key and token = p_token and state = 'active'
    returning attempts
  )
  select coalesce((select attempts from held), 0);
$$;

create or replace function public.renew_background_job(p_key text, p_token uuid, p_lease_seconds integer)
returns boolean
language sql
security definer
set search_path = public
as $$
  with held as (
    update public.background_jobs
    set lease_until = clock_timestamp() + make_interval(secs => p_lease_seconds)
    where key = p_key and token = p_token and state = 'active'
    returning 1
  )
  select exists (select 1 from held);
$$;

-- Frees the job, or with a cooldown keeps it from being started again for that long.
create or replace function public.finish_background_job(p_key text, p_token uuid, p_cooldown_seconds integer default 0)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_cooldown_seconds > 0 then
    update public.background_jobs
    set state = 'cooldown', lease_until = clock_timestamp() + make_interval(secs => p_cooldown_seconds)
    where key = p_key and token = p_token;
  else
    delete from public.background_jobs where key = p_key and token = p_token;
  end if;
end;
$$;

-- One allowance shared by every machine, for an outside limit that is per project (Google's imports a
-- minute). Each call books the next free moment and returns how many milliseconds to wait for it.
create table if not exists public.shared_rate_limits (
  name text primary key,
  next_at timestamptz not null
);

alter table public.shared_rate_limits enable row level security;
revoke all on table public.shared_rate_limits from public, anon, authenticated;

create or replace function public.reserve_rate_slot(p_name text, p_per_minute integer, p_burst integer default 1)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gap interval := make_interval(secs => 60.0 / greatest(p_per_minute, 1));
  v_slot timestamptz;
begin
  insert into public.shared_rate_limits as limits (name, next_at)
  values (p_name, clock_timestamp() - v_gap * (greatest(p_burst, 1) - 1) + v_gap)
  on conflict (name) do update
    set next_at = greatest(limits.next_at, clock_timestamp() - v_gap * (greatest(p_burst, 1) - 1)) + v_gap
  returning next_at - v_gap into v_slot;
  return greatest(0, ceil(extract(epoch from (v_slot - clock_timestamp())) * 1000))::integer;
end;
$$;

revoke all on function public.claim_background_job(text, text, text, uuid, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.begin_background_job(text, uuid, integer) from public, anon, authenticated;
revoke all on function public.renew_background_job(text, uuid, integer) from public, anon, authenticated;
revoke all on function public.finish_background_job(text, uuid, integer) from public, anon, authenticated;
revoke all on function public.reserve_rate_slot(text, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_background_job(text, text, text, uuid, integer, integer, integer) to service_role;
grant execute on function public.begin_background_job(text, uuid, integer) to service_role;
grant execute on function public.renew_background_job(text, uuid, integer) to service_role;
grant execute on function public.finish_background_job(text, uuid, integer) to service_role;
grant execute on function public.reserve_rate_slot(text, integer, integer) to service_role;
