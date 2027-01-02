import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const imageRoute = await readFile(
  new URL("../app/api/supplier/products/image/route.ts", import.meta.url),
  "utf8",
);
const localRequestRoute = await readFile(
  new URL("../app/api/local-order-requests/route.ts", import.meta.url),
  "utf8",
);

test("supplier draft-image upload authenticates before privileged access", () => {
  const authIndex = imageRoute.indexOf("authClient.auth.getUser(token)");
  const adminIndex = imageRoute.indexOf("createSupabaseAdminClient()");
  assert.ok(authIndex >= 0 && adminIndex > authIndex);
  assert.match(imageRoute, /!authData\.user/);
});

test("only approved marketplace suppliers and restaurants can upload draft images", () => {
  assert.match(imageRoute, /supplier\.status !== "approved"/);
  assert.match(imageRoute, /\["marketplace_supplier", "restaurant"\]\.includes\(supplier\.business_type\)/);
  assert.match(imageRoute, /\.eq\("user_id", authData\.user\.id\)/);
  assert.match(imageRoute, /\.eq\("id", productId\)\.eq\("supplier_id", supplier\.id\)/);
  assert.match(imageRoute, /MAX_IMAGE_BYTES = 5 \* 1024 \* 1024/);
  assert.match(imageRoute, /detectImage\(bytes\)/);
});

test("local request intake stays hard-locked regardless of environment flags", () => {
  assert.match(localRequestRoute, /function localRequestIntakeReady\(\): boolean\s*\{\s*return false;\s*\}/);
  assert.match(localRequestRoute, /localRequestIntakeReady\(\)\s*&&\s*process\.env\.WISAL_LAUNCH_APPROVED === "true"\s*&&\s*process\.env\.WISAL_LOCAL_REQUEST_INTAKE_ENABLED === "true"/);
  const postIndex = localRequestRoute.indexOf("export async function POST");
  const gateIndex = localRequestRoute.indexOf("if (!LOCAL_REQUEST_INTAKE_ENABLED)", postIndex);
  assert.ok(postIndex >= 0 && gateIndex > postIndex);
});

test("local request endpoint accepts only restaurant and generic marketplace sourcing requests", () => {
  assert.match(localRequestRoute, /!\["restaurant", "other"\]\.includes\(requestType\)/);
  assert.doesNotMatch(localRequestRoute, /\["restaurant", "grocery", "other"\]\.includes\(requestType\)/);
});


test("authenticated clients cannot read or directly write internal raw product fields", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20270102113606_restrict_authenticated_raw_product_columns.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /REVOKE SELECT \(supplier_id, name, description, price, image_url\)[\s\S]*?ON TABLE public\.products FROM authenticated/i);
  assert.match(migration, /REVOKE INSERT \(category_id, description, image_url, is_active, name, price, stock, supplier_id\)[\s\S]*?ON TABLE public\.products FROM authenticated/i);
  assert.match(migration, /owner-scoped server API/i);
});
