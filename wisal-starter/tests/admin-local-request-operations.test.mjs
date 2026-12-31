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

test("local request RLS exposes no admin notes to customers and defines no browser write policy", async () => {
  const columnGrant = await readFile(new URL("../supabase/migrations/20261231032331_restrict_local_request_customer_visible_columns.sql", import.meta.url), "utf8");
  const readPolicy = await readFile(new URL("../supabase/migrations/20261231034223_optimize_local_request_read_policy.sql", import.meta.url), "utf8");
  assert.match(columnGrant, /revoke select on table public\.local_order_requests from authenticated/);
  const grant = columnGrant.match(/grant select \(([\s\S]*?)\)\s*on public\.local_order_requests to authenticated/);
  assert.ok(grant, "customer-visible column grant must be explicit");
  assert.doesNotMatch(grant[1], /admin_notes/i, "internal admin notes must never be granted to customers");
  assert.match(readPolicy, /for select/i);
  assert.match(readPolicy, /customer_id = \(select auth\.uid\(\)\)/);
  assert.match(readPolicy, /p\.role = 'admin'/);
  assert.doesNotMatch(readPolicy, /for (insert|update|delete)/i, "this migration must not grant browser writes");
});


test("admin local request PATCH enforces its body limit while streaming, including chunked requests", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /const MAX_PATCH_BODY_BYTES = 8_192/);
  assert.match(source, /async function readLimitedJson\(request: NextRequest\)/);
  assert.match(source, /Number\(declaredLength\) > MAX_PATCH_BODY_BYTES/);
  assert.match(source, /totalBytes > MAX_PATCH_BODY_BYTES/);
  assert.match(source, /await reader\.cancel\(\)/);
  assert.match(source, /const body = await readLimitedJson\(request\)/);
  assert.match(source, /body === "too_large"/);
  assert.doesNotMatch(source, /await request\.json\(\)/);
});
