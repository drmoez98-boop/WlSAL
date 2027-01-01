import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20261231104311_wisal_secure_order_lifecycle_20261227000200.sql", import.meta.url),
  "utf8",
);
const optimized = await readFile(
  new URL("../supabase/migrations/20261231190000_optimize_wisal_order_rls_and_payment_index.sql", import.meta.url),
  "utf8",
);

test("orders and order items use authenticated SELECT-only row-level security", () => {
  assert.match(migration, /alter table public\.orders enable row level security/i);
  assert.match(migration, /alter table public\.order_items enable row level security/i);
  assert.match(migration, /revoke all on public\.orders from anon, authenticated/i);
  assert.match(migration, /revoke all on public\.order_items from anon, authenticated/i);
  assert.match(migration, /grant select on public\.orders to authenticated/i);
  assert.match(migration, /grant select on public\.order_items to authenticated/i);
  assert.match(optimized, /for select to authenticated[\s\S]*?customer_id = \(select auth\.uid\(\)\)[\s\S]*?wisal_is_admin/i);
  assert.match(optimized, /for select to authenticated[\s\S]*?o\.customer_id = \(select auth\.uid\(\)\)[\s\S]*?wisal_is_admin[\s\S]*?wisal_is_supplier_for/i);
});

test("supplier line visibility requires an approved supplier linked to the authenticated user", () => {
  assert.match(migration, /s\.id = p_supplier_id and s\.user_id = auth\.uid\(\) and s\.status = 'approved'/i);
  assert.match(migration, /auth\.uid\(\) is not null and exists/i);
});

test("customer order RLS exposes no browser write policies", () => {
  assert.doesNotMatch(migration, /create policy[\s\S]{0,250}for (?:insert|update|delete) to (?:anon|authenticated)/i);
  assert.doesNotMatch(optimized, /create policy[\s\S]{0,250}for (?:insert|update|delete) to (?:anon|authenticated)/i);
});
