import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routeUrl = new URL("../app/api/orders/status/route.ts", import.meta.url);
const migrationUrl = new URL("../supabase/migrations/20270101030000_wisal_atomic_admin_order_status.sql", import.meta.url);

test("admin order status route delegates status and history writes to one atomic database function", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /wisal_admin_update_order_status_atomic/);
  assert.match(source, /p_actor_user_id: actor\.user\.id/);
  assert.doesNotMatch(source, /\.from\("order_status_history"\)\.insert/);
  assert.doesNotMatch(source, /\.from\("orders"\)\s*\.update/);
});

test("atomic order status function locks, validates, updates and records history in one transaction", async () => {
  const source = await readFile(migrationUrl, "utf8");
  assert.match(source, /security definer/);
  assert.match(source, /where id = p_actor_user_id and role = 'admin'/);
  assert.match(source, /for update/);\n  assert.match(source, /from public\\.order_items[\\s\\S]*?for update/);
  assert.match(source, /p_next_status is null/);\n  assert.match(source, /payment_status is distinct from 'paid'/);\n  assert.match(source, /Order status transition is not allowed/);
  assert.match(source, /payment_status <> 'paid'/);
  assert.match(source, /insert into public\.order_status_history/);
  assert.match(source, /revoke all on function[\s\S]*from public, anon, authenticated/);
  assert.match(source, /grant execute on function[\s\S]*to service_role/);
});
