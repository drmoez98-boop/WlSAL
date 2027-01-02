import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const updateRoute = await readFile(
  new URL("../app/api/supplier/products/update/route.ts", import.meta.url),
  "utf8",
);
const productsRoute = await readFile(
  new URL("../app/api/supplier/products/route.ts", import.meta.url),
  "utf8",
);
const supplierDashboard = await readFile(
  new URL("../components/SupplierDashboard.tsx", import.meta.url),
  "utf8",
);

test("supplier product update authenticates the bearer token before privileged database access", () => {
  const authIndex = updateRoute.indexOf("auth.auth.getUser(token)");
  const adminIndex = updateRoute.indexOf("createSupabaseAdminClient()");
  assert.ok(authIndex >= 0 && adminIndex > authIndex);
  assert.match(updateRoute, /!userData\.user/);
});

test("supplier product update requires an approved supplier linked to the authenticated user", () => {
  assert.match(updateRoute, /\.from\("suppliers"\)[\s\S]*?\.eq\("user_id", userData\.user\.id\)/);
  assert.match(updateRoute, /supplier\.status !== "approved"/);
  assert.match(updateRoute, /\["marketplace_supplier","restaurant"\]\.includes\(supplier\.business_type\)/);
  assert.doesNotMatch(updateRoute, /grocery/i, "legacy grocery partners must not create or update active catalog drafts");
  assert.match(productsRoute, /allowedBusinessTypes = \["marketplace_supplier", "restaurant"\]/);
});

test("supplier product update checks ownership on both lookup and mutation", () => {
  const lookup = updateRoute.indexOf('.from("products").select("id,is_active")');
  const mutation = updateRoute.indexOf('.from("products").update({');
  assert.ok(lookup >= 0 && mutation > lookup);
  assert.match(updateRoute.slice(lookup, mutation), /\.eq\("supplier_id", supplier\.id\)/);
  assert.match(updateRoute.slice(mutation), /\.eq\("id", productId\)\.eq\("supplier_id", supplier\.id\)/);
});

test("supplier edits reset moderation and never return internal financial fields", () => {
  assert.match(updateRoute, /customer_price: null, is_active: false/);
  assert.match(updateRoute, /storefront_name: null, storefront_description: null, storefront_image_url: null/);
  assert.match(updateRoute, /\.select\("id,name,description,price,stock,image_url,is_active,created_at"\)/);
  assert.doesNotMatch(updateRoute, /\.select\([^\n]*(?:supplier_supply_price|customer_price|wisal_margin)/i);
});

test("supplier product listing is scoped to the supplier associated with the bearer identity", () => {
  const getIndex = productsRoute.indexOf("export async function GET");
  const authIndex = productsRoute.indexOf("authClient.auth.getUser(token)", getIndex);
  const supplierIndex = productsRoute.indexOf('.eq("user_id", authData.user.id)', getIndex);
  const productsIndex = productsRoute.indexOf('.from("products")', getIndex);
  assert.ok(getIndex >= 0 && authIndex > getIndex && supplierIndex > authIndex && productsIndex > supplierIndex);
  assert.match(productsRoute.slice(productsIndex), /\.eq\("supplier_id", supplier\.id\)/);
  assert.match(productsRoute.slice(getIndex, productsIndex), /supplier\.status !== "approved"/);
  assert.match(productsRoute.slice(getIndex, productsIndex), /allowedBusinessTypes\.includes\(supplier\.business_type/);
});

test("legacy grocery supplier dashboard remains readable but cannot edit or add catalog items", () => {
  assert.ok(supplierDashboard.includes('supplier.business_type !== "grocery"'));
  assert.ok(supplierDashboard.includes('grocery: "بقالة (سجل سابق)"'));
  assert.ok(supplierDashboard.includes('supplier.business_type !== "grocery" && supplier.business_type !== "cafe"'));
});
