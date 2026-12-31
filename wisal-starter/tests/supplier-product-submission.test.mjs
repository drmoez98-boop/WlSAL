import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routeUrl = new URL("../app/api/supplier/products/route.ts", import.meta.url);
const dashboardUrl = new URL("../components/SupplierDashboard.tsx", import.meta.url);

test("supplier product API authenticates and verifies supplier ownership and approval before service-role insert", async () => {
  const source = await readFile(routeUrl, "utf8");
  const authIndex = source.indexOf("authClient.auth.getUser(token)");
  const adminIndex = source.indexOf("createSupabaseAdminClient()");
  const supplierIndex = source.indexOf('.eq("user_id", authData.user.id)');
  const insertIndex = source.indexOf('.from("products")');
  assert.ok(authIndex >= 0 && adminIndex > authIndex, "verify bearer token before creating privileged client");
  assert.ok(supplierIndex > adminIndex && insertIndex > supplierIndex, "verify supplier ownership before product insert");
  assert.match(source, /profile\.role !== "supplier"/);
  assert.match(source, /supplier\.status !== "approved"/);
  assert.match(source, /allowedBusinessTypes = \["marketplace_supplier", "restaurant", "grocery"\]/);
});

test("supplier product API writes internal supply price but returns only customer-safe fields", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /supplier_supply_price: price/);
  assert.match(source, /customer_price: null/);
  assert.match(source, /is_active: false/);
  assert.match(source, /\.select\("id,name,description,price,stock,image_url,is_active,created_at"\)/);
  assert.doesNotMatch(source, /\.select\([^\n]*supplier_supply_price/);
});

test("supplier dashboard submits products through the authenticated server API", async () => {
  const source = await readFile(dashboardUrl, "utf8");
  assert.match(source, /fetch\("\/api\/supplier\/products"/);
  assert.match(source, /Authorization: `Bearer \${accessToken}`/);
  assert.doesNotMatch(source, /from\("products"\)\.insert/);
});

test("supplier product price is clearly described as a base price before WISAL costs", async () => {
  const source = await readFile(dashboardUrl, "utf8");
  assert.match(source, /السعر الأساسي للصنف قبل تكاليف وِصال/);
  assert.match(source, /السعر النهائي للعميل يُحدد بعد مراجعة الإدارة وإضافة التكاليف والهامش المعتمد/);
});
