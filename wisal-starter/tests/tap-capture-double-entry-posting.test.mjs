import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20270101000000_wisal_tap_capture_double_entry_posting.sql", import.meta.url), "utf8");

test("verified Tap capture posts balanced clearing and unallocated customer funds", () => {
  assert.match(migration, /'1000'[\s\S]*?'debit_minor',p_amount_minor/);
  assert.match(migration, /'1150'[\s\S]*?'credit_minor',p_amount_minor/);
  assert.match(migration, /public\.wisal_post_balanced_journal\(/);
  assert.match(migration, /'tap-capture:' \|\| p_provider_charge_id/);
  assert.match(migration, /v_order_status = 'cancelled'[\s\S]*?payment_status = 'disputed'/);
});

test("capture journal posting remains atomic with the payment event", () => {
  assert.match(migration, /security definer[\s\S]*?set search_path = ''/);
  assert.match(migration, /for update/);
  assert.match(migration, /if v_duplicate then[\s\S]*?return jsonb_build_object\('duplicate', true/);
  assert.match(migration, /grant execute on function public\.wisal_apply_tap_charge_event[\s\S]*?to service_role/);
});

test("capture funds remain unallocated until approved accounting rules exist", () => {
  assert.match(migration, /Customer collections awaiting allocation/);
  assert.match(migration, /Tap sandbox capture — funds awaiting allocation/);
  assert.doesNotMatch(migration, /supplier_payable|wisal_retained|delivery_cost|tax payable/i);
  assert.doesNotMatch(migration, /WISAL_LAUNCH_APPROVED\s*=/);
});
