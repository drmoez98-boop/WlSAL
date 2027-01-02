import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("new supplier registrations are restricted at the database boundary", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20270102113610_restrict_new_supplier_business_types.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /DROP POLICY IF EXISTS "Users can insert own supplier record"/i);
  assert.match(migration, /ON public\.suppliers[\s\S]*?FOR INSERT[\s\S]*?TO authenticated/i);
  assert.match(migration, /user_id = \(SELECT auth\.uid\(\)\)/i);
  assert.match(migration, /status = 'pending'/i);
  assert.match(migration, /business_type IN \('marketplace_supplier', 'restaurant'\)/i);
  assert.doesNotMatch(migration, /business_type IN \([^)]*grocery/i);
});

test("new product draft RLS also excludes deferred supplier activities", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20270102113610_restrict_new_supplier_business_types.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /DROP POLICY IF EXISTS "Approved suppliers submit products"/i);
  assert.match(migration, /ON public\.products[\s\S]*?FOR INSERT[\s\S]*?TO authenticated/i);
  assert.match(migration, /is_active = false[\s\S]*?customer_price IS NULL/i);
  assert.match(migration, /s\.user_id = \(SELECT auth\.uid\(\)\)/i);
  assert.match(migration, /s\.status = 'approved'/i);
  assert.match(migration, /s\.business_type IN \('marketplace_supplier', 'restaurant'\)/i);
  assert.doesNotMatch(migration, /s\.business_type IN \([^)]*grocery/i);
});

test("partner registration UI exposes only the two launch activities", async () => {
  const source = await readFile(new URL("../components/SupplierRegistration.tsx", import.meta.url), "utf8");
  const businessTypes = source.slice(source.indexOf("const businessTypes"), source.indexOf("const businessTypeLabel"));
  assert.match(businessTypes, /marketplace_supplier/);
  assert.match(businessTypes, /restaurant/);
  assert.doesNotMatch(businessTypes, /grocery|cafe|بقالة|مقهى/i);
});
