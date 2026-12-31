import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261231220000_wisal_customer_order_notifications.sql", import.meta.url), "utf8");
const orderMigration = await readFile(new URL("../supabase/migrations/20261231210000_wisal_atomic_order_creation_and_stock_reservation.sql", import.meta.url), "utf8");
const ordersApi = await readFile(new URL("../app/api/orders/route.ts", import.meta.url), "utf8");
const statusApi = await readFile(new URL("../app/api/orders/status/route.ts", import.meta.url), "utf8");

test("notification outbox is private and customer reads are column-limited", () => {
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on public\.order_notification_outbox from public, anon, authenticated/i);
  assert.match(migration, /grant select \(id, order_id, event_type, customer_title, customer_message, created_at\)/i);
  assert.match(migration, /recipient_user_id = \(select auth\.uid\(\)\)/i);
});

test("only fixed verified order states create customer updates", () => {
  for (const state of ["confirmed", "shipped", "delivered", "cancelled"]) {
    assert.ok(migration.includes("when '" + state + "'"));
  }
  assert.match(migration, /Pending\/unpaid, unknown, or intermediate states are not customer confirmations/);
  assert.match(migration, /v_order\.payment_status <> 'paid'/);
});

test("notifications are idempotent and do not send externally", () => {
  assert.match(migration, /idempotency_key text not null unique/i);
  assert.match(migration, /on conflict \(idempotency_key\) do nothing/i);
  assert.match(migration, /This migration creates an outbox only; it sends no email, SMS, or WhatsApp messages/i);
  assert.doesNotMatch(migration, /net\.http_post|http_post\s*\(/i);
});

test("supplier identity and internal commercial fields are absent from customer messages", () => {
  assert.doesNotMatch(migration, /supplier_name|supplier_id|supplier_supply_price|wisal_margin|procurement/i);
});

test("order creation is server-only, idempotent, and locks stock rows", () => {
  assert.match(orderMigration, /for update of p/i);
  assert.match(orderMigration, /orders_checkout_request_key_uidx/i);
  assert.ok(orderMigration.includes("grant execute on function public.wisal_create_order_atomic") && orderMigration.includes("to service_role"));
  assert.match(orderMigration, /from public,\s*anon,\s*authenticated/i);
  assert.ok(ordersApi.includes('auth.role !== "customer"'));
});

test("expiry is bounded and paid orders are excluded from stock release", () => {
  assert.match(orderMigration, /for update skip locked/i);
  assert.match(orderMigration, /p_limit > 500/i);
  assert.match(orderMigration, /new\.payment_status <> 'paid'/i);
  assert.match(orderMigration, /stock_released_at is null/i);
});

test("supplier and admin status transitions enforce payment and fulfilment gates", () => {
  assert.ok(statusApi.includes('order.payment_status !== "paid"'));
  assert.match(statusApi, /lines\.every/);
  assert.match(statusApi, /handed_to_courier/);
  assert.ok(statusApi.includes('.eq("payment_status", current.payment_status)'));
});
