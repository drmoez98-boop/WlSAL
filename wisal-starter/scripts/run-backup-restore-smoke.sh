#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL must point to the disposable CI PostgreSQL service}"
DUMP_FILE="/tmp/wisal-ci-backup.dump"
RESTORE_URL="${DATABASE_URL%/wisal_test}/wisal_restore_test"
ADMIN_URL="${DATABASE_URL%/wisal_test}/postgres"
before="$(psql "$DATABASE_URL" -X -q -A -t -v ON_ERROR_STOP=1 -c "select (select count(*) from public.orders)::text || ':' || (select coalesce(sum(stock),0) from public.products)::text || ':' || has_function_privilege('service_role','public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text)','EXECUTE')::text || ':' || has_function_privilege('anon','public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text)','EXECUTE')::text")"
pg_dump --format=custom --no-owner --file="$DUMP_FILE" "$DATABASE_URL"
psql "$ADMIN_URL" -X -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS wisal_restore_test WITH (FORCE)"
psql "$ADMIN_URL" -X -v ON_ERROR_STOP=1 -c "CREATE DATABASE wisal_restore_test"
pg_restore --no-owner --dbname="$RESTORE_URL" "$DUMP_FILE"
after="$(psql "$RESTORE_URL" -X -q -A -t -v ON_ERROR_STOP=1 -c "select (select count(*) from public.orders)::text || ':' || (select coalesce(sum(stock),0) from public.products)::text || ':' || has_function_privilege('service_role','public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text)','EXECUTE')::text || ':' || has_function_privilege('anon','public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text)','EXECUTE')::text")"
[[ "$before" == "$after" ]] || { echo "Restore verification mismatch: before=$before after=$after"; exit 1; }
echo "PASS: logical PostgreSQL backup restored with matching order count, stock total, and RPC grants ($after)."
