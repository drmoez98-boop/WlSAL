import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20270101140000_require_approved_supplier_for_storefront.sql", import.meta.url),
  "utf8",
);

test("public storefront and raw product reads require an approved launch-scope supplier", () => {
  assert.match(migration, /SECURITY DEFINER[\s\S]*?SET search_path = ''/i);
  assert.match(migration, /s\.status = 'approved'/);
  assert.match(migration, /s\.business_type IN \('marketplace_supplier', 'restaurant'\)/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.wisal_supplier_is_approved\(uuid\) TO anon, authenticated/i);
  assert.match(migration, /nullif\(btrim\(storefront_name\), ''\) IS NOT NULL/i);
  assert.match(migration, /public\.wisal_supplier_is_approved\(supplier_id\)/);
  assert.match(migration, /security_barrier = true, security_invoker = true/i);
});

test("security-invoker storefront checks supplier approval without exposing supplier_id", () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.wisal_product_supplier_is_approved\(p_product_id uuid\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i);
  assert.match(migration, /JOIN public\.suppliers s ON s\.id = p\.supplier_id/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.wisal_product_supplier_is_approved\(uuid\) TO anon, authenticated/i);
  const viewDefinition = migration.slice(migration.indexOf("CREATE OR REPLACE VIEW public.wisal_storefront_products"));
  assert.match(viewDefinition, /public\.wisal_product_supplier_is_approved\(id\)/i);
  assert.doesNotMatch(viewDefinition, /supplier_id/i);
});
