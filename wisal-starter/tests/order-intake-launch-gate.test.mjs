import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(
  new URL("../app/api/orders/route.ts", import.meta.url),
  "utf8",
);

test("order intake fails closed until official launch is explicitly enabled", () => {
  assert.match(route, /WISAL_LAUNCH_APPROVED !== "true" \|\| process\.env\.WISAL_ORDER_INTAKE_ENABLED !== "true"/);
  assert.match(route, /استقبال الطلبات غير مفعّل حاليًا/);
  assert.match(route, /return fail\([\s\S]*503\)/);
  assert.ok(route.indexOf("WISAL_ORDER_INTAKE_ENABLED") < route.indexOf("authenticate(request)"));
});
