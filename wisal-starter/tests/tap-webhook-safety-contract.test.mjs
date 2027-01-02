import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const webhook = await readFile(new URL("../app/api/payments/tap/webhook/route.ts", import.meta.url), "utf8");
const migration = await readFile(new URL("../supabase/migrations/20261231230000_wisal_record_late_tap_captures.sql", import.meta.url), "utf8");

test("Tap webhook enforces the body limit while streaming", () => {
  assert.match(webhook, /const MAX_BODY_BYTES = 64 \* 1024/);
  assert.match(webhook, /request\.body\.getReader\(\)/);
  assert.match(webhook, /total > MAX_BODY_BYTES/);
  assert.match(webhook, /reader\.cancel\(/);
  assert.doesNotMatch(webhook, /await request\.text\(\)/);
});

test("late captured Tap payment is recorded without reviving a cancelled order", () => {
  assert.match(migration, /if v_order_status = 'cancelled' then/);
  assert.match(migration, /set payment_status = 'disputed'/);
  assert.match(migration, /'captured_needs_review'/);
  assert.match(migration, /'customer_collection', 'credit'/);
  assert.match(migration, /set processed_at = now\(\)/);
  assert.match(migration, /grant execute on function public\.wisal_apply_tap_charge_event/);
});

const checkout = await readFile(new URL("../app/api/payments/tap/checkout/route.ts", import.meta.url), "utf8");

test("Tap checkout remains hard-locked until server-side delivery and tax pricing are approved", () => {
  assert.match(checkout, /function checkoutPricingReady\(\): boolean\s*\{\s*return false;\s*\}/);
  assert.match(checkout, /if \(!checkoutPricingReady\(\)\)/);
  assert.match(checkout, /إتمام الطلب متوقف حتى اعتماد احتساب التوصيل والضرائب/);
  assert.ok(checkout.indexOf("if (!checkoutPricingReady())") < checkout.indexOf("await createTapSandboxCharge"));
});
