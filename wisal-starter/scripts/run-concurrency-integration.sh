#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL must point to the disposable CI PostgreSQL service}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MIGRATIONS="$ROOT/supabase/migrations"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$ROOT/tests/concurrency-fixture.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270102113606_restrict_authenticated_raw_product_columns.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "DO \$\$ BEGIN
  IF has_column_privilege('authenticated','public.products','supplier_id','SELECT')
    OR has_column_privilege('authenticated','public.products','name','SELECT')
    OR has_column_privilege('authenticated','public.products','description','SELECT')
    OR has_column_privilege('authenticated','public.products','price','SELECT')
    OR has_column_privilege('authenticated','public.products','image_url','SELECT') THEN
    RAISE EXCEPTION 'Authenticated raw product columns remain readable';
  END IF;
  IF has_column_privilege('authenticated','public.products','supplier_id','INSERT')
    OR has_column_privilege('authenticated','public.products','name','INSERT')
    OR has_column_privilege('authenticated','public.products','price','INSERT') THEN
    RAISE EXCEPTION 'Authenticated direct product inserts remain possible';
  END IF;
  IF NOT has_column_privilege('authenticated','public.products','storefront_name','SELECT')
    OR NOT has_column_privilege('authenticated','public.products','customer_price','SELECT') THEN
    RAISE EXCEPTION 'Privacy-safe storefront columns were revoked';
  END IF;
END \$\$;"
python3 - "$MIGRATIONS/20261231210000_wisal_atomic_order_creation_and_stock_reservation.sql" "$ROOT/tests/atomic-checkout-function.sql" <<'PY'
import pathlib, re, sys
source = pathlib.Path(sys.argv[1]).read_text()
match = re.search(r"create or replace function public\.wisal_create_order_atomic\([\s\S]*?\n\$\$;", source, re.I)
if not match:
    raise SystemExit("Could not extract the production atomic checkout function")
pathlib.Path(sys.argv[2]).write_text(match.group(0) + "\n")
PY
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$ROOT/tests/atomic-checkout-function.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "grant execute on function public.wisal_create_order_atomic(uuid,text,jsonb,text,text,text,text) to service_role"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20261231235900_wisal_concurrent_checkout_idempotency.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101020000_wisal_private_order_cost_snapshots.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101100000_index_order_cost_snapshot_foreign_keys.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$ROOT/tests/order-cost-snapshot-indexes-integration.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101025000_wisal_restore_checkout_idempotency.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101030000_wisal_atomic_admin_order_status.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101040000_index_fulfillment_history_foreign_keys.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$ROOT/tests/fulfillment-history-indexes-integration.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101060000_wisal_notification_recipient_foreign_key.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$ROOT/tests/notification-recipient-fk-integration.sql"
seed() {
  local stock="$1"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "
    truncate public.order_status_history, public.order_items, public.orders, public.products, public.suppliers, public.profiles, auth.users cascade;
    insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111');
    insert into public.profiles(id,role) values ('11111111-1111-4111-8111-111111111111','customer');
    insert into public.suppliers(id,status) values ('22222222-2222-4222-8222-222222222222','approved');
    insert into public.products(id,supplier_id,is_active,customer_price,stock,supplier_supply_price,shipping_cost,customs_cost,other_costs,wisal_margin,storefront_name,name)
      values ('33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222',true,10.00,$stock,4.00,1.00,0.50,0.50,4.00,'CI product','CI product');
  "
}
call_sql() {
  local key="$1"
  printf "select pg_sleep(0.4); set role service_role; select public.wisal_create_order_atomic('11111111-1111-4111-8111-111111111111','%s', '[{\"product_id\":\"33333333-3333-4333-8333-333333333333\",\"quantity\":1}]'::jsonb, 'Test address 123','Riyadh','North','966500000000');\n" "$key"
}
echo "Testing same customer/request-key race..."
seed 5
call_sql "same-request-key-0001" | psql "$DATABASE_URL" -X -q -A -t -v ON_ERROR_STOP=1 > /tmp/wisal-race-a.out & A=$!
call_sql "same-request-key-0001" | psql "$DATABASE_URL" -X -q -A -t -v ON_ERROR_STOP=1 > /tmp/wisal-race-b.out & B=$!
wait "$A"; wait "$B"
ID_A="$(tail -n 1 /tmp/wisal-race-a.out | tr -d '[:space:]')"
ID_B="$(tail -n 1 /tmp/wisal-race-b.out | tr -d '[:space:]')"
[[ -n "$ID_A" && "$ID_A" == "$ID_B" ]] || { echo "Same-key calls returned different/empty IDs"; cat /tmp/wisal-race-a.out /tmp/wisal-race-b.out; exit 1; }
COUNT="$(psql "$DATABASE_URL" -X -q -A -t -c 'select count(*) from public.orders' | tr -d '[:space:]')"
STOCK="$(psql "$DATABASE_URL" -X -q -A -t -c "select stock from public.products where id='33333333-3333-4333-8333-333333333333'" | tr -d '[:space:]')"
[[ "$COUNT" == "1" && "$STOCK" == "4" ]] || { echo "Same-key invariant failed: orders=$COUNT stock=$STOCK"; exit 1; }
echo "PASS: same key returned $ID_A twice; one order; stock=4."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$ROOT/tests/order-cost-snapshot-integration.sql"

echo "Testing different-key race for the last stock unit..."
seed 1
call_sql "different-request-key-0001" | psql "$DATABASE_URL" -X -q -A -t -v ON_ERROR_STOP=1 > /tmp/wisal-race-c.out 2>/tmp/wisal-race-c.err & C=$!
call_sql "different-request-key-0002" | psql "$DATABASE_URL" -X -q -A -t -v ON_ERROR_STOP=1 > /tmp/wisal-race-d.out 2>/tmp/wisal-race-d.err & D=$!
set +e
wait "$C"; RC_C=$?
wait "$D"; RC_D=$?
set -e
if [[ "$RC_C" -eq 0 && "$RC_D" -eq 0 ]] || [[ "$RC_C" -ne 0 && "$RC_D" -ne 0 ]]; then
  echo "Expected exactly one last-stock request to succeed; exit codes $RC_C/$RC_D"
  cat /tmp/wisal-race-c.err /tmp/wisal-race-d.err
  exit 1
fi
COUNT="$(psql "$DATABASE_URL" -X -q -A -t -c 'select count(*) from public.orders' | tr -d '[:space:]')"
STOCK="$(psql "$DATABASE_URL" -X -q -A -t -c "select stock from public.products where id='33333333-3333-4333-8333-333333333333'" | tr -d '[:space:]')"
[[ "$COUNT" == "1" && "$STOCK" == "0" ]] || { echo "Last-stock invariant failed: orders=$COUNT stock=$STOCK"; exit 1; }
echo "PASS: exactly one last-stock request succeeded; one order; stock=0."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$ROOT/tests/atomic-order-status-integration.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20261231240001_wisal_double_entry_journal_foundation.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101000000_wisal_tap_capture_double_entry_posting.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101050000_wisal_tap_charge_monotonicity.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101010000_wisal_tap_refund_workflow.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101023132_wisal_refund_state_monotonicity_guard.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$ROOT/tests/finance-journal-refund-integration.sql"

# Verify the server-only per-customer local-request quota.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATIONS/20270101054512_local_request_rate_limit.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$ROOT/tests/local-request-rate-limit-integration.sql"

# Race eight independent sessions against a five-request quota. Exactly five
# requests must consume an allowed slot; the atomic upsert serializes the rest.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "delete from public.wisal_local_request_rate_limits where user_id='abababab-abab-4aba-8aba-abababababab'"
rm -f /tmp/wisal-quota-*.out
for i in $(seq 1 8); do
  psql "$DATABASE_URL" -X -q -A -t -v ON_ERROR_STOP=1 \
    -c "set role service_role; select public.wisal_consume_local_request_quota('abababab-abab-4aba-8aba-abababababab',5,3600)" \
    > "/tmp/wisal-quota-$i.out" &
done
wait
ALLOWED="$(grep -hxc 't' /tmp/wisal-quota-*.out | awk '{sum += $1} END {print sum+0}')"
DENIED="$(grep -hxc 'f' /tmp/wisal-quota-*.out | awk '{sum += $1} END {print sum+0}')"
[[ "$ALLOWED" == "5" && "$DENIED" == "3" ]] || {
  echo "Atomic local request quota race failed: allowed=$ALLOWED denied=$DENIED"
  cat /tmp/wisal-quota-*.out
  exit 1
}
echo "PASS: eight concurrent local requests produced exactly five allowed and three denied."
