import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20270102153855_limit_public_product_policy_to_anon.sql", import.meta.url),
  "utf8",
);

test("public product policy applies only to anonymous visitors", () => {
  assert.match(migration, /DROP POLICY IF EXISTS "Public can view priced active WISAL products"/);
  assert.match(migration, /CREATE POLICY "Public can view priced active WISAL products"[\s\S]*FOR SELECT[\s\S]*TO anon/);
  assert.match(migration, /private\.wisal_supplier_is_approved\(supplier_id\)/);
  assert.doesNotMatch(migration, /TO anon,\s*authenticated/);
});
