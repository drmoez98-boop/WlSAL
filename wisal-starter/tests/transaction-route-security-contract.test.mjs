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
  const migration = await read("../supabase/migrations/20270101030000_wisal_atomic_admin_order_status.sql");
  assert.match(route, /wisal_supplier_update_fulfillment_atomic/);
  assert.match(route, /actor[.]role !== "admin"/);
  assert.match(migration, /status = 'approved'/);
  assert.match(migration, /supplier_id = v_supplier_id/);
  assert.match(migration, /v_payment_status is distinct from 'paid'/);
  assert.match(migration, /Supplier fulfillment transition is not allowed/);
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
  assert.match(route, /WISAL_CHECKOUT_MODE !== "sandbox"/);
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


test("order history API scopes customer reads and strips private customer data from supplier responses", async () => {
  const route = await read("../app/api/orders/route.ts");
  const getIndex = route.indexOf("export async function GET");
  assert.ok(getIndex >= 0);
  const getRoute = route.slice(getIndex);

  // Every read requires a verified bearer token and a server-checked profile.
  assert.match(route, /auth\.auth\.getUser\(token\)/);
  assert.match(route, /\.from\("profiles"\)\.select\("role"\)/);

  // Customers can read only their own orders.
  assert.match(getRoute, /auth\.role === "customer"[\s\S]*?query = query\.eq\("customer_id", auth\.user\.id\)/);

  // Suppliers must be approved, and see only paid orders containing their own lines.
  assert.match(getRoute, /supplier\.status !== "approved"/);
  assert.match(getRoute, /query = query\.eq\("payment_status", "paid"\)/);
  assert.match(getRoute, /\.from\("order_items"\)\.select\("order_id"\)\.eq\("supplier_id", supplier\.id\)/);
  assert.match(getRoute, /query = query\.in\("id", orderIds\)/);
  assert.match(getRoute, /order\.order_items\.filter\(\(line:[\s\S]*?line\.supplier_id === supplierId\)/);

  // Supplier response is an explicit allowlist; customer address, phone, and totals never leave the server.
  const supplierResponseStart = getRoute.indexOf('if (auth.role === "supplier") {\n        return {');
  const supplierResponseEnd = getRoute.indexOf('\n      }\n      return {', supplierResponseStart);
  assert.ok(supplierResponseStart >= 0 && supplierResponseEnd > supplierResponseStart);
  const supplierResponse = getRoute.slice(supplierResponseStart, supplierResponseEnd);
  assert.match(supplierResponse, /id: order\.id/);
  assert.match(supplierResponse, /order_items: ownLines\.map/);
  assert.doesNotMatch(supplierResponse, /customer_id|delivery_address|delivery_city|delivery_district|customer_phone|total_amount|items_subtotal|delivery_amount|tax_amount/);

  // Admin is the only remaining role allowed to read the complete operational record.
  assert.match(getRoute, /auth\.role !== "admin"/);
});
