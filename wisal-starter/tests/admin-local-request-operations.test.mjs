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
