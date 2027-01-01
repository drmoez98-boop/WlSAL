import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("customer order intake cannot be enabled by deployment environment variables alone", async () => {
  const source = await read("../app/api/orders/route.ts");
  assert.match(source, /function orderIntakeReady\(\): boolean\s*\{\s*return false;/);
  assert.match(source, /orderIntakeReady\(\)\s*&&\s*process\.env\.WISAL_LAUNCH_APPROVED === "true"\s*&&\s*process\.env\.WISAL_ORDER_INTAKE_ENABLED === "true"/);
  assert.ok(source.indexOf("if (!CUSTOMER_ORDER_INTAKE_ENABLED)") < source.indexOf("const auth = await authenticate(request)"));
  assert.match(source, /return fail\([\s\S]*?503\)/);
});

test("local restaurant and grocery request intake remains source-locked before authentication or writes", async () => {
  const source = await read("../app/api/local-order-requests/route.ts");
  assert.match(source, /function localRequestIntakeReady\(\): boolean\s*\{\s*return false;/);
  assert.match(source, /localRequestIntakeReady\(\)\s*&&\s*process\.env\.WISAL_LAUNCH_APPROVED === "true"\s*&&\s*process\.env\.WISAL_LOCAL_REQUEST_INTAKE_ENABLED === "true"/);
  assert.ok(source.indexOf("if (!LOCAL_REQUEST_INTAKE_ENABLED)") < source.indexOf("const authorization"));
  assert.ok(source.indexOf("if (!LOCAL_REQUEST_INTAKE_ENABLED)") < source.indexOf("createSupabaseAdminClient()"));
  assert.match(source, /return errorResponse\([\s\S]*?503\)/);
});

test("Tap checkout is hard-disabled until server-calculated delivery and tax pricing is implemented", async () => {
  const source = await read("../app/api/payments/tap/checkout/route.ts");
  assert.match(source, /function checkoutPricingReady\(\): boolean\s*\{\s*return false;/);
  assert.ok(source.indexOf("if (!checkoutPricingReady())") >= 0);
  assert.ok(source.indexOf("if (!checkoutPricingReady())") < source.indexOf("getTapSandboxConfig()"));
  assert.match(source, /WISAL_CHECKOUT_MODE !== "sandbox"/);
});

test("Tap charge and refund webhooks cannot process events outside explicitly configured sandbox mode", async () => {
  const charge = await read("../app/api/payments/tap/webhook/route.ts");
  const refund = await read("../app/api/payments/tap/refund-webhook/route.ts");
  assert.ok(charge.indexOf('process.env.WISAL_CHECKOUT_MODE !== "sandbox"') < charge.indexOf("readBoundedBody(request)"));
  assert.ok(refund.indexOf('process.env.WISAL_CHECKOUT_MODE !== "sandbox"') < refund.indexOf("request.body?.getReader()"));
  assert.match(charge, /return fail\("Tap charge webhook is disabled\.", 503\)/);
  assert.match(refund, /return fail\("Refund webhook is disabled\.", 503\)/);
});

test("admin refund execution remains sandbox-only and checks the gate before admin/provider work", async () => {
  const source = await read("../app/api/admin/finance/refunds/route.ts");
  assert.ok(source.indexOf('if (process.env.WISAL_CHECKOUT_MODE !== "sandbox")') < source.indexOf("getTapSandboxConfig()"));
  assert.ok(source.indexOf('if (process.env.WISAL_CHECKOUT_MODE !== "sandbox")') < source.indexOf("getAdmin(request)"));
  assert.match(source, /return fail\("استرداد Tap التجريبي غير مفعّل\.", 503\)/);
});
