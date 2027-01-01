-- Atomic, server-only per-customer throttling for supervised local request intake.
-- One row per customer; the upsert serializes concurrent submissions for the same account.
create table if not exists public.wisal_local_request_rate_limits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.wisal_local_request_rate_limits enable row level security;
revoke all on public.wisal_local_request_rate_limits from public, anon, authenticated;
grant all on public.wisal_local_request_rate_limits to service_role;

create or replace function public.wisal_consume_local_request_quota(
  p_user_id uuid,
  p_limit integer default 5,
  p_window_seconds integer default 3600
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_user_id is null or p_limit < 1 or p_limit > 100 or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid local request quota parameters';
  end if;

  insert into public.wisal_local_request_rate_limits as current_quota
    (user_id, window_started_at, request_count, updated_at)
  values (p_user_id, now(), 1, now())
  on conflict (user_id) do update
    set window_started_at = case
          when current_quota.window_started_at <= now() - make_interval(secs => p_window_seconds)
            then now()
          else current_quota.window_started_at
        end,
        request_count = case
          when current_quota.window_started_at <= now() - make_interval(secs => p_window_seconds)
            then 1
          else current_quota.request_count + 1
        end,
        updated_at = now()
  returning request_count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.wisal_consume_local_request_quota(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.wisal_consume_local_request_quota(uuid, integer, integer) to service_role;

comment on table public.wisal_local_request_rate_limits is
  'Private per-customer quota state for supervised local request intake; service-role access only.';
comment on function public.wisal_consume_local_request_quota(uuid, integer, integer) is
  'Atomically consumes one per-customer local request quota slot; callable only by service_role.';
