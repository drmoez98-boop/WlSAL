import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routeUrl = new URL("../app/api/admin/local-order-requests/route.ts", import.meta.url);
const componentUrl = new URL("../components/LocalRequestsAdmin.tsx", import.meta.url);

test("admin local request API verifies the bearer session and admin role", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /auth\.auth\.getUser\(token\)/);
  assert.match(source, /profile\?\.role !== "admin"/);
  assert.match(source, /createSupabaseAdminClient/);
  assert.match(source, /export async function GET/);
  assert.match(source, /export async function PATCH/);
  assert.match(source, /admin_notes/);
});

test("admin local request interface uses the protected API and keeps intake non-transactional", async () => {
  const source = await readFile(componentUrl, "utf8");
  assert.match(source, /\/api\/admin\/local-order-requests/);
  assert.match(source, /لا تنشئ طلب شراء مدفوعًا/);
  assert.match(source, /ملاحظات داخلية/);
});

test("admin local request API enforces forward-only operational status transitions", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /const allowedTransitions: Record<RequestStatus/);
  assert.match(source, /pending_review: \["merchant_confirmation", "cancelled"\]/);
  assert.match(source, /merchant_confirmation: \["quote_prepared", "cancelled"\]/);
  assert.match(source, /quote_prepared: \["awaiting_customer_approval", "cancelled"\]/);
  assert.match(source, /awaiting_customer_approval: \["fulfilled", "cancelled"\]/);
  assert.match(source, /cancelled: \[\]/);
  assert.match(source, /fulfilled: \[\]/);
  assert.match(source, /return fail\("لا يمكن نقل الطلب من حالته الحالية إلى الحالة المطلوبة\.", 409\)/);
  assert.match(source, /\.eq\("status", currentStatus\)/, "update must guard against concurrent status changes");
});
