import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20261231240000_wisal_security_invoker_and_notification_dedupe.sql", import.meta.url),
  "utf8",
);

test("admin and RLS helper RPCs are changed to SECURITY INVOKER", () => {
  for (const signature of [
    "ALTER FUNCTION public.admin_update_supplier_status(uuid, text) SECURITY INVOKER;",
    "ALTER FUNCTION public.wisal_admin_list_products() SECURITY INVOKER;",
    "ALTER FUNCTION public.wisal_admin_save_product(uuid, numeric, numeric, numeric, numeric, text, text, text) SECURITY INVOKER;",
    "ALTER FUNCTION public.wisal_admin_set_product_active(uuid, boolean) SECURITY INVOKER;",
    "ALTER FUNCTION public.wisal_is_admin() SECURITY INVOKER;",
    "ALTER FUNCTION public.wisal_is_supplier_for(uuid) SECURITY INVOKER;",
  ]) {
    assert.ok(migration.includes(signature), "missing hardening statement: " + signature);
  }
});

test("one idempotent in-app trigger handles every customer-visible order state", () => {
  for (const state of ["confirmed", "shipped", "delivered", "cancelled"]) {
    assert.ok(migration.includes("WHEN '" + state + "' THEN"));
  }
  assert.match(migration, /ON CONFLICT \(idempotency_key\) DO NOTHING/i);
  assert.match(migration, /'in_app'/i);
  assert.match(migration, /DROP TRIGGER IF EXISTS wisal_order_status_notification ON public\.orders/i);
  assert.match(migration, /DROP FUNCTION IF EXISTS public\.wisal_emit_order_status_update\(\)/i);
});

test("order history foreign keys receive covering indexes", () => {
  assert.match(migration, /ON public\.order_status_history \(order_id\)/i);
  assert.match(migration, /ON public\.order_status_history \(actor_user_id\)/i);
});
