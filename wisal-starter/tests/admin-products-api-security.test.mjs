import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../app/api/admin/products/route.ts", import.meta.url), "utf8");
const dashboard = await readFile(new URL("../components/AdminDashboard.tsx", import.meta.url), "utf8");
const migration = await readFile(new URL("../supabase/migrations/20261231240000_wisal_security_invoker_and_notification_dedupe.sql", import.meta.url), "utf8");

test("admin product API verifies bearer identity and admin role before service-role access", () => {
  assert.match(route, /auth\.auth\.getUser\(token\)/);
  assert.match(route, /profile\?\.role !== "admin"/);
  assert.match(route, /createSupabaseAdminClient\(\)/);
  assert.match(route, /export async function GET/);
  assert.match(route, /export async function PATCH/);
  assert.match(route, /MAX_BODY_BYTES = 16_384/);
  assert.match(route, /size > MAX_BODY_BYTES/);
});

test("admin API validates each action and calculates customer price server-side", () => {
  for (const action of ["supplier_status", "product_active", "product_pricing"]) {
    assert.ok(route.includes('action === "' + action + '"'));
  }
  assert.match(route, /customer_price: formatMinorUnits\(customerPriceMinor\)/);
  assert.match(route, /supplier_supply_price/);
  assert.match(route, /select\("id,supplier_id,customer_price"\)/);
  assert.match(route, /supplier\.status !== "approved"/);
  assert.match(route, /if \(status === "approved"\)/);
  assert.match(route, /candidate\.business_type\)/);
  assert.match(route, /اعتماد النشاط مؤجل خارج نطاق إطلاق وِصال الحالي/);
  assert.match(route, /\["marketplace_supplier", "restaurant"\]\.includes\(supplier\.business_type\)/);
  assert.match(route, /parsed\.protocol !== "https:"/);
});

test("admin dashboard no longer invokes privileged public RPCs directly", () => {
  assert.match(dashboard, /callAdminProductsApi\("GET"\)/);
  assert.match(dashboard, /action: "supplier_status"/);
  assert.match(dashboard, /action: "product_active"/);
  assert.match(dashboard, /action: "product_pricing"/);
  assert.doesNotMatch(dashboard, /\.rpc\("(?:admin_update_supplier_status|wisal_admin_list_products|wisal_admin_save_product|wisal_admin_set_product_active)"/);
});

test("exposed admin SECURITY DEFINER RPC execution is revoked from all browser roles", () => {
  for (const statement of [
    "REVOKE ALL ON FUNCTION public.admin_update_supplier_status(uuid, text) FROM PUBLIC, anon, authenticated;",
    "REVOKE ALL ON FUNCTION public.wisal_admin_list_products() FROM PUBLIC, anon, authenticated;",
    "REVOKE ALL ON FUNCTION public.wisal_admin_save_product(uuid, numeric, numeric, numeric, numeric, text, text, text) FROM PUBLIC, anon, authenticated;",
    "REVOKE ALL ON FUNCTION public.wisal_admin_set_product_active(uuid, boolean) FROM PUBLIC, anon, authenticated;",
  ]) assert.ok(migration.includes(statement), "missing privilege revocation: " + statement);
  assert.match(migration, /ALTER FUNCTION public\.wisal_is_admin\(\) SECURITY INVOKER/i);
  assert.match(migration, /ALTER FUNCTION public\.wisal_is_supplier_for\(uuid\) SECURITY INVOKER/i);
});
