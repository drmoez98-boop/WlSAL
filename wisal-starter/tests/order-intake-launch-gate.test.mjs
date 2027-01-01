import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(
  new URL("../app/api/orders/route.ts", import.meta.url),
  "utf8",
);

test("customer order intake requires both explicit launch approval and its dedicated switch", () => {
  assert.match(route, /process\.env\.WISAL_LAUNCH_APPROVED === "true"/);
  assert.match(route, /process\.env\.WISAL_ORDER_INTAKE_ENABLED === "true"/);
  assert.match(route, /function orderIntakeReady\(\): boolean\s*\{\s*return false;/);\n  assert.match(route, /orderIntakeReady\(\)\s*&&[\s\S]*WISAL_LAUNCH_APPROVED/);\n  assert.match(route, /إنشاء الطلبات متوقف حتى اكتمال الاعتماد القانوني والتشغيلي والتسعير والدفع/);
  assert.match(route, /return fail\([\s\S]*503\)/);
  assert.ok(route.indexOf("CUSTOMER_ORDER_INTAKE_ENABLED") < route.indexOf("const auth = await authenticate(request)"));
});
