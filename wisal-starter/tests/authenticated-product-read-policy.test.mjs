import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20270102162555_require_approved_supplier_for_authenticated_product_reads.sql", import.meta.url),
  "utf8",
);

test("authenticated product reads cannot bypass current supplier approval", () => {
  assert.match(migration, /DROP POLICY IF EXISTS "Authenticated can view allowed products"/);
  assert.match(migration, /CREATE POLICY "Authenticated can view allowed products"/);
  assert.match(migration, /private\.wisal_supplier_is_approved\(supplier_id\)/);
  assert.match(migration, /is_active = true[\s\S]*customer_price IS NOT NULL[\s\S]*NULLIF\(BTRIM\(storefront_name\), ''\) IS NOT NULL/);
  assert.match(migration, /s\.user_id = \(SELECT auth\.uid\(\)\)/);
  assert.match(migration, /p\.role = 'admin'/);
  assert.doesNotMatch(migration, /OR \(\s*is_active = true\s*AND customer_price IS NOT NULL\s*\)/);
});
