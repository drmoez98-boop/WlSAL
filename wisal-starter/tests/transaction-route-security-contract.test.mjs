import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("order creation requires a verified customer and bounded, idempotent request", async () => {
  const route = await read("../app/api/orders/route.ts");
  assert.match(route, /authorization\.startsWith\("Bearer "\)/);
  assert.match(route, /auth\.auth\.getUser\(token\)/);
  assert.match(route, /auth\.role !== "customer"/);
  assert.match(route, /WISAL_LAUNCH_APPROVED === "true"/);
  assert.match(route, /WISAL_ORDER_INTAKE_ENABLED === "true"/);
  assert.ok(route.indexOf("CUSTOMER_ORDER_INTAKE_ENABLED") < route.indexOf("const auth = await authenticate(request)"));
  assert.match(route, /readBody\(request\)/);
  assert.match(route, /maxBytes = 16_384/);
  assert.match(route, /requestKey\.length < 16/);
  assert.match(route, /wisal_create_order_atomic/);
  assert.match(route, /paymentStatus: "unpaid"/);
});

test("supplier fulfillment cannot start before payment and is scoped to owned lines", async () => {
  const route = await read("../app/api/orders/status/route.ts");
  assert.match(route, /supplier\.status !== "approved"/);
  assert.match(route, /\.eq\("supplier_id", supplier\.id\)/);
  assert.match(route, /order\.payment_status !== "paid"/);
  assert.match(route, /lineTransitions\[line\.fulfillment_status\]/);
  assert.match(route, /\.eq\("fulfillment_status", line\.fulfillment_status\)/);
  assert.match(route, /actor\.role !== "admin"/);
  assert.match(route, /wisal_admin_update_order_status_atomic/);
  assert.match(route, /لم يتم اعتماد التحديث/);
  assert.doesNotMatch(route, /\.from\("order_status_history"\)\.insert/);
});

test("Tap checkout remains sandbox-only and binds the charge to the authenticated customer's order", async () => {
  const route = await read("../app/api/payments/tap/checkout/route.ts");
  assert.match(route, /WISAL_CHECKOUT_MODE !== "sandbox"/);
  assert.match(route, /authClient\.auth\.getUser\(token\)/);
  assert.match(route, /order\.customer_id !== authData\.user\.id/);
  assert.match(route, /toMinorUnits\(order\.total_amount\)/);
  assert.match(route, /itemsTotalMinor !== amountMinor/);
  assert.match(route, /idempotencyKey/);
  assert.match(route, /environment: "sandbox"/);
});

test("Tap webhook requires signature, provider-side retrieval and exact payment-intent matching", async () => {
  const route = await read("../app/api/payments/tap/webhook/route.ts");
  assert.match(route, /verifyTapChargeWebhook\(charge, hashstring, config\.secretKey\)/);
  assert.match(route, /retrieveTapSandboxCharge\(\{ chargeId: charge\.id \}\)/);
  assert.match(route, /verifiedReference\?\.order !== orderId/);
  assert.match(route, /intent\.environment !== "sandbox"/);
  assert.match(route, /Number\(intent\.amount_minor\) !== Math\.round\(amount \* 100\)/);
  assert.match(route, /wisal_apply_tap_charge_event/);
});

test("browser payment redirect never confirms or changes payment state; expiry endpoint requires cron secret", async () => {
  const redirect = await read("../app/api/payments/tap/redirect/route.ts");
  const expiry = await read("../app/api/internal/orders/expire/route.ts");
  assert.match(redirect, /browser redirect is never payment proof/i);
  assert.doesNotMatch(redirect, /wisal_apply_tap_charge_event|\.update\(/);
  assert.match(expiry, /authorization !==/);
  assert.match(expiry, /Bearer/);
  assert.match(expiry, /process\.env\.CRON_SECRET/);
  assert.match(expiry, /wisal_expire_unpaid_orders/);
});


test("Tap refund webhook validates numeric Content-Length before reading the body", async () => {
  const route = await read("../app/api/payments/tap/refund-webhook/route.ts");
  assert.ok(route.includes('declaredLength && /^\\d+$/.test(declaredLength)'));
  assert.match(route, /total > 64 \* 1024/);
});
