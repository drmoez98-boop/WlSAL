import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routeUrl = new URL("../app/api/local-order-requests/route.ts", import.meta.url);

test("local request API requires a valid bearer token before privileged database access", async () => {
  const source = await readFile(routeUrl, "utf8");
  const authIndex = source.indexOf("authClient.auth.getUser(token)");
  const adminIndex = source.indexOf("createSupabaseAdminClient()");
  const insertIndex = source.indexOf('.from("local_order_requests").insert');
  assert.ok(authIndex >= 0 && adminIndex > authIndex && insertIndex > adminIndex);
  assert.match(source, /profile\.role !== "customer"/);
});

test("local request API rejects malformed optional merchant values and non-string fields", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /body\.preferredMerchant === undefined/);
  assert.match(source, /body\.preferredMerchant === null \|\| typeof body\.preferredMerchant === "string"/);
  for (const field of ["requestType", "description", "quantity", "city", "district", "address", "phone"]) {
    assert.match(source, new RegExp(`typeof body\\.${field} !== "string"`));
  }
});

test("local request API enforces bounded request fields and phone format", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /MAX_REQUEST_BODY_BYTES = 16_384/);
  assert.match(source, /description\.length < 3 \|\| description\.length > 1200/);
  assert.match(source, /preferredMerchant\.length > 160/);
  assert.match(source, /!\/\^\\\+\?\[0-9\]\{8,15\}\$\//);
});

test("local request intake is explicitly a review request, not a paid order", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /استلم وِصال طلبك للمراجعة/);
  assert.match(source, /قبل تأكيد أي مبلغ/);
  assert.match(source, /\.select\("id,status,created_at"\)/);
});


test("local customer request intake requires launch approval and its dedicated switch", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /process\.env\.WISAL_LAUNCH_APPROVED === "true"/);
  assert.match(source, /process\.env\.WISAL_LOCAL_REQUEST_INTAKE_ENABLED === "true"/);
  assert.match(source, /function localRequestIntakeReady\(\): boolean\s*\{\s*return false;/);
  assert.match(source, /localRequestIntakeReady\(\)\s*&&[\s\S]*WISAL_LAUNCH_APPROVED/);
  assert.match(source, /استقبال الطلبات المحلية متوقف حتى اكتمال اعتماد الشركاء والتوصيل والدعم والإطلاق/);
  assert.ok(source.indexOf("LOCAL_REQUEST_INTAKE_ENABLED") < source.indexOf("authClient.auth.getUser(token)"));
});


test("local request intake enforces a private atomic per-customer hourly quota before insert", async () => {
  const source = await readFile(routeUrl, "utf8");
  const quotaIndex = source.indexOf('admin.rpc("wisal_consume_local_request_quota"');
  const insertIndex = source.indexOf('.from("local_order_requests").insert');
  assert.ok(quotaIndex >= 0 && insertIndex > quotaIndex, "quota must be consumed before request insertion");
  assert.match(source, /p_limit: 5/);
  assert.match(source, /p_window_seconds: 3600/);
  assert.match(source, /quotaError/);
  assert.match(source, /withinQuota !== true/);
  assert.match(source, /status: 429/);
  assert.match(source, /Retry-After/);
});
