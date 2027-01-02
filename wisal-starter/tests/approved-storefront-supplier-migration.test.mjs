import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20270102113615_require_approved_supplier_for_storefront.sql", import.meta.url),
  "utf8",
);

test("public storefront approval helpers are isolated in the non-exposed private schema", () => {
  assert.match(migration, /CREATE SCHEMA IF NOT EXISTS private/i);
  assert.match(migration, /REVOKE ALL ON SCHEMA private FROM PUBLIC/i);
  assert.match(migration, /GRANT USAGE ON SCHEMA private TO anon, authenticated/i);
  assert.match(migration, /private\.wisal_supplier_is_approved\(p_supplier_id uuid\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i);
  assert.match(migration, /private\.wisal_product_supplier_is_approved\(p_product_id uuid\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION private\.wisal_supplier_is_approved\(uuid\) TO anon, authenticated/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION private\.wisal_product_supplier_is_approved\(uuid\) TO anon, authenticated/i);
  assert.match(migration, /DROP FUNCTION IF EXISTS public\.wisal_supplier_is_approved\(uuid\)/i);
  assert.match(migration, /DROP FUNCTION IF EXISTS public\.wisal_product_supplier_is_approved\(uuid\)/i);
  assert.doesNotMatch(migration, /GRANT EXECUTE ON FUNCTION public\.wisal_/i);
});

test("public product RLS and the security-invoker storefront enforce approved launch partners", () => {
  assert.match(migration, /s\.status = 'approved'/);
  assert.match(migration, /s\.business_type IN \('marketplace_supplier', 'restaurant'\)/);
  assert.match(migration, /private\.wisal_supplier_is_approved\(supplier_id\)/);
  assert.match(migration, /nullif\(btrim\(storefront_name\), ''\) IS NOT NULL/i);
  assert.match(migration, /security_barrier = true, security_invoker = true/i);
  const viewDefinition = migration.slice(migration.indexOf("CREATE OR REPLACE VIEW public.wisal_storefront_products"));
  assert.match(viewDefinition, /private\.wisal_product_supplier_is_approved\(id\)/i);
  assert.doesNotMatch(viewDefinition, /supplier_id/i);
});
