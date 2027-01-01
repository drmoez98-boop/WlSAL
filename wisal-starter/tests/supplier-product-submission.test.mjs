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
  assert.match(source, /!\["customer", "supplier"\]\.includes\(profile\.role\)/);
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

test("supplier product API rejects implicit numeric coercion and unsafe stock values", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /function parseNumericInput\(value: unknown\): number/);
  assert.match(source, /typeof value === "number"/);
  assert.match(source, /typeof value === "string" && value\.trim\(\) !== ""/);
  assert.match(source, /!Number\.isSafeInteger\(stock\)/);
  assert.match(source, /!Number\.isFinite\(price\)/);
});

test("supplier product API validates optional field types and image URL boundaries", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /typeof body\.description !== "string"/);
  assert.match(source, /typeof body\.imageUrl !== "string"/);
  assert.match(source, /typeof body\.categoryId !== "string"/);
  assert.match(source, /imageUrl\.length > 2048/);
  assert.match(source, /parsed\.username \|\| parsed\.password/);
});

test("supplier dashboard submits products through the authenticated server API", async () => {
  const source = await readFile(dashboardUrl, "utf8");
  assert.match(source, /fetch\(editingProductId \? "\/api\/supplier\/products\/update" : "\/api\/supplier\/products"/);
  assert.match(source, /method: editingProductId \? "PATCH" : "POST"/);
  assert.match(source, /Authorization: `Bearer \$\{accessToken\}`/);
  assert.doesNotMatch(source, /from\("products"\)\.insert/);
});

test("supplier product price is clearly described as a base price before WISAL costs", async () => {
  const source = await readFile(dashboardUrl, "utf8");
  assert.match(source, /السعر الأساسي للصنف قبل تكاليف وِصال/);
  assert.match(source, /السعر النهائي للعميل يُحدد بعد مراجعة الإدارة وإضافة التكاليف والهامش المعتمد/);
});


test("supplier product reads are server-side and scoped to the authenticated supplier", async () => {
  const route = await readFile(routeUrl, "utf8");
  const dashboard = await readFile(dashboardUrl, "utf8");
  const getIndex = route.indexOf("export async function GET");
  const authIndex = route.indexOf("authClient.auth.getUser(token)", getIndex);
  const ownerIndex = route.indexOf('.eq("user_id", authData.user.id)', getIndex);
  const productsIndex = route.indexOf('.from("products")', getIndex);
  assert.ok(getIndex >= 0 && authIndex > getIndex && ownerIndex > authIndex && productsIndex > ownerIndex);
  assert.match(route.slice(getIndex), /\.eq\("supplier_id", supplier\.id\)/);
  assert.match(route.slice(getIndex), /\.select\("id,name,description,price,stock,image_url,category_id,is_active,created_at"\)/);
  assert.match(dashboard, /fetch\("\/api\/supplier\/products"/);
  assert.doesNotMatch(dashboard, /supabase\s*\.from\("products"\)/);
});


test("authenticated browser roles cannot read raw supplier product columns", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20270101090000_restrict_authenticated_raw_product_columns.sql", import.meta.url), "utf8");
  assert.match(migration, /revoke select \(supplier_id, name, description, price, image_url\)/i);
  assert.match(migration, /from authenticated/i);
  assert.match(migration, /revoke insert \\(category_id, description, image_url, is_active, name, price, stock, supplier_id\\)/i);
  const script = await readFile(new URL("../scripts/run-concurrency-integration.sh", import.meta.url), "utf8");
  assert.ok(script.includes("20270101090000_restrict_authenticated_raw_product_columns.sql"));
  assert.match(script, /Authenticated raw product columns remain readable/);
});
