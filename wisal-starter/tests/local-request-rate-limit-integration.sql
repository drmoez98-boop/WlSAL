-- Executed only against disposable PostgreSQL in GitHub Actions.
-- Verify the private local-request quota, sequential boundaries, and window reset.

insert into auth.users(id) values
  ('abababab-abab-4aba-8aba-abababababab')
on conflict (id) do nothing;

insert into public.profiles(id, role)
values ('abababab-abab-4aba-8aba-abababababab','customer')
on conflict (id) do update set role='customer';

do $quota$
begin
  if not has_table_privilege('anon','public.wisal_local_request_rate_limits','SELECT')
     and not has_table_privilege('authenticated','public.wisal_local_request_rate_limits','SELECT')
     and not has_table_privilege('anon','public.wisal_local_request_rate_limits','INSERT')
     and not has_table_privilege('authenticated','public.wisal_local_request_rate_limits','INSERT') then
    null;
  else
    raise exception 'Browser role can access private local request quota state';
  end if;
  if has_function_privilege('anon','public.wisal_consume_local_request_quota(uuid,integer,integer)','EXECUTE')
     or has_function_privilege('authenticated','public.wisal_consume_local_request_quota(uuid,integer,integer)','EXECUTE')
     or not has_function_privilege('service_role','public.wisal_consume_local_request_quota(uuid,integer,integer)','EXECUTE') then
    raise exception 'Local request quota RPC grants are not server-only';
  end if;
end;
$quota$;

set role service_role;
do $quota$
declare
  i integer;
begin
  for i in 1..5 loop
    if not public.wisal_consume_local_request_quota('abababab-abab-4aba-8aba-abababababab',5,3600) then
      raise exception 'Quota rejected request % before the configured limit', i;
    end if;
  end loop;
  if public.wisal_consume_local_request_quota('abababab-abab-4aba-8aba-abababababab',5,3600) then
    raise exception 'Quota allowed a sixth request inside the same window';
  end if;
end;
$quota$;
reset role;

update public.wisal_local_request_rate_limits
set window_started_at = now() - interval '2 hours', request_count = 99
where user_id = 'abababab-abab-4aba-8aba-abababababab';

set role service_role;
do $quota$
begin
  if not public.wisal_consume_local_request_quota('abababab-abab-4aba-8aba-abababababab',5,3600) then
    raise exception 'Expired quota window did not reset';
  end if;
end;
$quota$;
reset role;

do $quota$
begin
  if (select request_count from public.wisal_local_request_rate_limits
      where user_id='abababab-abab-4aba-8aba-abababababab') <> 1 then
    raise exception 'Expired quota window did not reset the request counter to one';
  end if;
end;
$quota$;

select 'PASS: private local request quota grants, sequential limit, and window reset' as result;
