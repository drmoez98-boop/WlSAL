import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20270102190000_restaurant_menu_foundation.sql", import.meta.url),
  "utf8",
);

test("restaurant menu has independent sections, items, option groups and choices", () => {
  for (const table of [
    "restaurant_menu_sections",
    "restaurant_menu_items",
    "restaurant_menu_option_groups",
    "restaurant_menu_option_choices",
  ]) assert.match(migration, new RegExp("CREATE TABLE IF NOT EXISTS public\\." + table, "i"));
  assert.match(migration, /preparation_minutes integer/);
  assert.match(migration, /base_price numeric\(12,2\) NOT NULL CHECK \(base_price > 0\)/);
  assert.match(migration, /additional_price numeric\(12,2\) NOT NULL DEFAULT 0/);
});

test("menu drafts are private to currently approved restaurant owners and admins", () => {
  assert.match(migration, /s\.user_id = auth\.uid\(\)/);
  assert.match(migration, /s\.status = 'approved'/);
  assert.match(migration, /s\.business_type = 'restaurant'/);
  assert.match(migration, /private\.wisal_is_approved_restaurant_owner\(restaurant_id\) OR private\.wisal_is_admin\(\)/);
  assert.match(migration, /ALTER TABLE public\.restaurant_menu_items ENABLE ROW LEVEL SECURITY/i);
  assert.match(migration, /REVOKE ALL ON public\.restaurant_menu_sections[\s\S]*FROM PUBLIC, anon, authenticated/i);
});

test("public menu views expose only safe columns and filter to published available meals", () => {
  assert.match(migration, /mi\.is_published = true\s+AND mi\.is_available = true/);
  assert.match(migration, /sec\.is_active = true/);
  assert.match(migration, /private\.wisal_restaurant_is_approved\(mi\.restaurant_id\)/);
  for (const view of [
    "wisal_public_restaurant_menu_sections",
    "wisal_public_restaurant_menu_items",
    "wisal_public_restaurant_menu_option_groups",
    "wisal_public_restaurant_menu_option_choices",
  ]) {
    const start = migration.indexOf("CREATE OR REPLACE VIEW public." + view);
    assert.ok(start >= 0, view + " must exist");
    const from = migration.indexOf("\nFROM ", start);
    assert.ok(from > start, "SELECT projection must exist for " + view);
    const projection = migration.slice(start, from);
    assert.doesNotMatch(projection, /supplier_id|restaurant_id|supplier_supply_price|customer_price/i);
  }
  assert.match(migration, /GRANT SELECT ON public\.wisal_public_restaurant_menu_sections[\s\S]*TO anon, authenticated/i);
});

test("restaurant menu migration does not enable orders, checkout, payment or dispatch", () => {
  assert.doesNotMatch(migration, /INSERT INTO public\.orders|CREATE POLICY.*orders|payment_intent|courier_dispatch/i);
  assert.match(migration, /does not create orders, checkout, payments, refunds or dispatch/i);
});
