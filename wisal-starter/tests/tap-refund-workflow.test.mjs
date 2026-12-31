import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20270101010000_wisal_tap_refund_workflow.sql", import.meta.url), "utf8");

test("refund requests are private, idempotent and reserve remaining captured balance", () => {
  assert.match(migration, /create table if not exists public\.payment_refunds/);
  assert.match(migration, /revoke all on public\.payment_refunds from public, anon, authenticated/);
  assert.match(migration, /for update/);
  assert.match(migration, /status in \('pending','accepted','refunded','unknown'\)/);
  assert.match(migration, /Refund amount exceeds the remaining captured balance/);
  assert.match(migration, /Refund idempotency key was reused with different details/);
});

test("only a verified completed refund changes payment/order state and posts a reversal", () => {
  assert.match(migration, /when 'REFUNDED' then v_next_status := 'refunded'/);
  assert.match(migration, /if v_next_status = 'refunded' then/);
  assert.match(migration, /public\.wisal_post_tap_refund_journal\(/);
  assert.match(migration, /set payment_status=case when v_refunded >= v_intent\.amount_minor then 'refunded' else 'partially_refunded' end/);
  assert.match(migration, /'1150'[\s\S]*?'debit_minor',p_amount_minor/);
  assert.match(migration, /'1000'[\s\S]*?'credit_minor',p_amount_minor/);
});

test("refund state changes are service-role only and sandbox constrained", () => {
  assert.match(migration, /v_intent\.environment <> 'sandbox'/);
  assert.match(migration, /grant execute on function public\.wisal_reserve_tap_refund[\s\S]*?to service_role/);
  assert.match(migration, /grant execute on function public\.wisal_apply_tap_refund_event[\s\S]*?to service_role/);
  assert.doesNotMatch(migration, /WISAL_LAUNCH_APPROVED\s*=/);
});


test("refund event lock order matches reservation order and journal reversal requires a completed refund", () => {
  const intentLock = migration.indexOf("from public.payment_intents\n  where id=v_payment_intent_id\n  for update");
  const refundLock = migration.indexOf("from public.payment_refunds\n  where id=p_refund_id\n  for update");
  assert.ok(intentLock >= 0 && refundLock > intentLock);
  assert.match(migration, /Only a verified completed refund may post a reversal journal/);
  assert.match(migration, /provider_refund_id=p_provider_refund_id[\s\S]*?status='refunded'/);
});
