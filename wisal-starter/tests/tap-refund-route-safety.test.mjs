import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const adminRoute = await readFile(new URL("../app/api/admin/finance/refunds/route.ts", import.meta.url), "utf8");
const webhookRoute = await readFile(new URL("../app/api/payments/tap/refund-webhook/route.ts", import.meta.url), "utf8");
const adapter = await readFile(new URL("../lib/payments/tap-client.mjs", import.meta.url), "utf8");

test("refund initiation is sandbox-only and admin-only", () => {
  assert.match(adminRoute, /WISAL_CHECKOUT_MODE !== "sandbox"/);
  assert.match(adminRoute, /profile\?\.role !== "admin"/);
  assert.match(adminRoute, /wisal_reserve_tap_refund/);
  assert.match(adminRoute, /wisal_apply_tap_refund_event/);
  assert.match(adminRoute, /Cache-Control.*no-store/);
});

test("refund retries use the same key and stop before Tap's 24-hour idempotency expiry", () => {
  assert.match(adminRoute, /reserved\.provider_refund_id/);
  assert.match(adminRoute, /20 \* 60 \* 60 \* 1000/);
  assert.match(adminRoute, /أوقفنا إعادة الإرسال التلقائي/);
  assert.match(adapter, /reference: \{ idempotent \}/);
});

test("refund webhooks verify signature and retrieve provider state before applying", () => {
  assert.match(webhookRoute, /verifyTapChargeWebhook/);
  assert.match(webhookRoute, /retrieveTapSandboxRefund/);
  assert.match(webhookRoute, /payload\.live_mode !== false/);
  assert.match(webhookRoute, /verifiedReference\?\.idempotent !== idempotencyKey/);
  assert.match(webhookRoute, /wisal_apply_tap_refund_event/);
});

test("refund adapter sends a private callback and only accepts refund objects", () => {
  assert.match(adapter, /api\/payments\/tap\/refund-webhook/);
  assert.match(adapter, /result\.object !== "refund"/);
  assert.match(adapter, /result\.id\.startsWith\("re_"/);
});
