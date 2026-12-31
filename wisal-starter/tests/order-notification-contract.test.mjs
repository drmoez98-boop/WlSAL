import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261231220000_wisal_customer_order_notifications.sql", import.meta.url), "utf8");

test("notification outbox is private and customer reads are column-limited", () => {
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on public\.order_notification_outbox from public, anon, authenticated/i);
  assert.match(migration, /grant select \(id, order_id, event_type, customer_title, customer_message, created_at\)/i);
  assert.match(migration, /recipient_user_id = \(select auth\.uid\(\)\)/i);
});

test("only fixed verified order states create customer updates", () => {
  for (const state of ["confirmed", "shipped", "delivered", "cancelled"]) {
    assert.match(migration, new RegExp("when '" + state + "'"));
  }
  assert.match(migration, /Pending\/unpaid, unknown, or intermediate states are not customer confirmations/);
  assert.match(migration, /v_order\.payment_status <> 'paid'/);
});

test("notifications are idempotent and do not send externally", () => {
  assert.match(migration, /idempotency_key text not null unique/i);
  assert.match(migration, /on conflict \(idempotency_key\) do nothing/i);
  assert.match(migration, /It sends no email, SMS, or WhatsApp messages/i);
  assert.doesNotMatch(migration, /net\.http_post|http_post\s*\(/i);
});

test("supplier identity and internal commercial fields are absent from customer messages", () => {
  assert.doesNotMatch(migration, /supplier_name|supplier_id|supplier_supply_price|wisal_margin|procurement/i);
});
