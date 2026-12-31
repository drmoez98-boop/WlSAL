import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20270101020000_wisal_private_order_cost_snapshots.sql", import.meta.url), "utf8");
const orderApi = await readFile(new URL("../app/api/orders/route.ts", import.meta.url), "utf8");
const financeApi = await readFile(new URL("../app/api/admin/finance/route.ts", import.meta.url), "utf8");

test("order creation snapshots all internal product cost components atomically", () => {
  assert.match(migration, /create table if not exists public\.wisal_order_item_cost_snapshots/);
  assert.match(migration, /order_id uuid not null references public\.orders\(id\)/);
  assert.match(migration, /supplier_id uuid not null references public\.suppliers\(id\)/);
  assert.match(migration, /quantity integer not null check \(quantity > 0\)/);
  assert.match(migration, /supplier_supply_price numeric\(12,2\) not null/);
  assert.match(migration, /shipping_cost numeric\(12,2\) not null/);
  assert.match(migration, /customs_cost numeric\(12,2\) not null/);
  assert.match(migration, /other_costs numeric\(12,2\) not null/);
  assert.match(migration, /wisal_margin numeric\(12,2\) not null/);
  assert.match(migration, /customer_price numeric\(12,2\) not null/);
  assert.match(migration, /returning id into v_order_item_id/);
  assert.match(migration, /insert into public\.wisal_order_item_cost_snapshots/);
  assert.match(migration, /v_product\.supplier_supply_price, v_product\.shipping_cost/);
});

test("cost snapshots are private to service role and immutable", () => {
  assert.match(migration, /alter table public\.wisal_order_item_cost_snapshots enable row level security/);
  assert.match(migration, /revoke all on public\.wisal_order_item_cost_snapshots from public, anon, authenticated/);
  assert.match(migration, /grant all on public\.wisal_order_item_cost_snapshots to service_role/);
  assert.match(migration, /before update or delete on public\.wisal_order_item_cost_snapshots/);
  assert.match(migration, /Order cost snapshots are immutable/);
});

test("customer and supplier order API does not select private cost snapshot data", () => {
  assert.doesNotMatch(orderApi, /wisal_order_item_cost_snapshots|supplier_supply_price_snapshot|wisal_margin_snapshot/);
  assert.match(orderApi, /product_name_snapshot,fulfillment_status/);
});

test("only the admin finance API can read private order cost snapshots", () => {
  assert.match(financeApi, /createSupabaseAdminClient\(\)/);
  assert.match(financeApi, /profile\?\.role !== "admin"/);
  assert.match(financeApi, /\.from\("wisal_order_item_cost_snapshots"\)/);
  assert.match(financeApi, /supplier_supply_price,shipping_cost,customs_cost,other_costs,wisal_margin/);
  assert.doesNotMatch(orderApi, /wisal_order_item_cost_snapshots|supplier_supply_price|wisal_margin/);
});
