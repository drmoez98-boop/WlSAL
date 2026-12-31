-- WISAL order access regression guard
-- Purpose: preserve fail-closed behavior until ownership-scoped customer and
-- supplier policies have been implemented and tested against separate identities.
-- This is an audit test only. It does not create policies or grant access.
--
-- Run in the Supabase SQL editor or CI against a disposable database.
-- Expected current result: PASS while orders/order_items remain inaccessible
-- to anon/authenticated. A future policy implementation must replace this guard
-- with positive customer/supplier visibility tests and cross-tenant denial tests.

do $$
declare
  target_table text;
  table_oid regclass;
begin
  foreach target_table in array array['public.orders', 'public.order_items'] loop
    table_oid := to_regclass(target_table);

    if table_oid is null then
      raise exception 'Required WISAL table is missing: %', target_table;
    end if;

    if not (select c.relrowsecurity from pg_class c where c.oid = table_oid) then
      raise exception 'RLS must remain enabled on %', target_table;
    end if;

    if exists (
      select 1
      from pg_policy p
      where p.polrelid = table_oid
    ) then
      raise exception
        'Unexpected policy exists on %. Replace this guard with identity-based access tests before allowing browser access.',
        target_table;
    end if;

    if has_table_privilege('anon', table_oid, 'SELECT')
       or has_table_privilege('anon', table_oid, 'INSERT')
       or has_table_privilege('anon', table_oid, 'UPDATE')
       or has_table_privilege('anon', table_oid, 'DELETE') then
      raise exception 'Anonymous browser role has table privileges on %', target_table;
    end if;

    if has_table_privilege('authenticated', table_oid, 'SELECT')
       or has_table_privilege('authenticated', table_oid, 'INSERT')
       or has_table_privilege('authenticated', table_oid, 'UPDATE')
       or has_table_privilege('authenticated', table_oid, 'DELETE') then
      raise exception 'Authenticated browser role has table privileges on %', target_table;
    end if;
  end loop;
end
$$;

select
  'PASS: orders and order_items remain fail-closed; do not enable browser access until customer/supplier isolation tests exist.'
  as result;
