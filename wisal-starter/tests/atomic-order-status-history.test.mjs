import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routeUrl = new URL("../app/api/orders/status/route.ts", import.meta.url);
const migrationUrl = new URL("../supabase/migrations/20270101030000_wisal_atomic_admin_order_status.sql", import.meta.url);

test("admin and supplier order status routes use server-only atomic audit functions", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /wisal_admin_update_order_status_atomic/);
  assert.match(source, /wisal_supplier_update_fulfillment_atomic/);
  assert.match(source, /p_actor_user_id: actor\.user\.id/);
  assert.match(source, /p_supplier_user_id: actor\.user\.id/);
  assert.doesNotMatch(source, /\.from\("order_status_history"\)\.insert/);
  assert.doesNotMatch(source, /\.from\("order_items"\)\s*\.update/);
});

test("admin status function locks order and fulfillment rows and records immutable history transactionally", async () => {
  const source = await readFile(migrationUrl, "utf8");
  assert.match(source, /security definer/);
  assert.match(source, /where id = p_actor_user_id and role = 'admin'/);
  assert.match(source, /for update/);
  assert.match(source, /from public\.order_items[\s\S]*?for update/);
  assert.match(source, /Order status transition is not allowed/);
  assert.match(source, /payment_status is distinct from 'paid'/);
  assert.match(source, /insert into public\.order_status_history/);
  assert.match(source, /wisal_order_status_history_immutable/);
  assert.match(source, /wisal_order_item_fulfillment_history_immutable/);
  assert.match(source, /revoke all on function[\s\S]*from public, anon, authenticated/);
  assert.match(source, /grant execute on function[\s\S]*to service_role/);
});

test("supplier fulfillment function checks ownership and payment and atomically records every transition", async () => {
  const source = await readFile(migrationUrl, "utf8");
  assert.match(source, /wisal_supplier_update_fulfillment_atomic/);
  assert.match(source, /where id = p_supplier_user_id and role = 'supplier'/);
  assert.match(source, /status = 'approved'/);
  assert.match(source, /v_payment_status is distinct from 'paid'/);
  assert.match(source, /supplier_id = v_supplier_id/);
  assert.match(source, /order_item_fulfillment_history/);
  assert.match(source, /Supplier fulfillment transition is not allowed/);
});

test("CI applies the status migration to disposable PostgreSQL and exercises rollback and audit immutability", async () => {
  const script = await readFile(new URL("../scripts/run-concurrency-integration.sh", import.meta.url), "utf8");
  const integration = await readFile(new URL("./atomic-order-status-integration.sql", import.meta.url), "utf8");
  assert.match(script, /20270101030000_wisal_atomic_admin_order_status\.sql/);
  assert.match(script, /atomic-order-status-integration\.sql/);
  assert.match(integration, /intentional CI history-write failure/);
  assert.match(integration, /Order status was not rolled back/);
  assert.match(integration, /unpaid supplier fulfillment/);
  assert.match(integration, /immutable order history rejection/);
});
