import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const uploadRouteUrl = new URL("../app/api/supplier/products/image/route.ts", import.meta.url);
const publishRouteUrl = new URL("../app/api/admin/products/image/route.ts", import.meta.url);
const migrationUrl = new URL("../supabase/migrations/20261231150000_add_supplier_draft_image_reference.sql", import.meta.url);
const supplierDashboardUrl = new URL("../components/SupplierDashboard.tsx", import.meta.url);
const adminDashboardUrl = new URL("../components/AdminDashboard.tsx", import.meta.url);
const adminPricingUrl = new URL("../components/AdminProductPricing.tsx", import.meta.url);

test("launch ACL assertions verify private draft bucket limits and public published-image delivery", async () => {
  const storageMigration = await readFile(new URL("../supabase/migrations/20261231140000_secure_product_image_storage.sql", import.meta.url), "utf8");
  const aclAssertions = await readFile(new URL("../scripts/assert-launch-acls.sql", import.meta.url), "utf8");
  assert.match(storageMigration, /'product-drafts',[\\s\\S]*?false,[\\s\\S]*?5242880/);
  assert.match(storageMigration, /'product-images',[\\s\\S]*?true,[\\s\\S]*?5242880/);
  assert.match(aclAssertions, /draft_bucket_public IS DISTINCT FROM false/);
  assert.match(aclAssertions, /draft_bucket_limit IS DISTINCT FROM 5242880/);
  assert.match(aclAssertions, /draft_bucket_mimes @> ARRAY\\['image\\/jpeg','image\\/png','image\\/webp'\\]/);
  assert.match(aclAssertions, /public_bucket_public IS DISTINCT FROM true/);
});

test("supplier image upload verifies bearer identity, supplier approval, and product ownership", async () => {
  const source = await readFile(uploadRouteUrl, "utf8");
  const authIndex = source.indexOf("authClient.auth.getUser(token)");
  const roleIndex = source.indexOf('!["customer", "supplier"].includes(profile.role)');
  const supplierIndex = source.indexOf('.eq("user_id", authData.user.id)');
  const productIndex = source.indexOf('.eq("id", productId).eq("supplier_id", supplier.id)');
  const uploadIndex = source.indexOf('.from("product-drafts").upload');
  assert.ok(authIndex >= 0 && roleIndex > authIndex);
  assert.ok(supplierIndex > roleIndex && productIndex > supplierIndex && uploadIndex > productIndex);
  assert.match(source, /supplier\.status !== "approved"/);
  assert.match(source, /!product \|\| product\.is_active/);
  assert.match(source, /draft_image_path: objectPath/);
});

test("supplier image upload enforces real file signatures, MIME agreement, and 5 MiB limit", async () => {
  const source = await readFile(uploadRouteUrl, "utf8");
  assert.match(source, /MAX_IMAGE_BYTES = 5 \* 1024 \* 1024/);
  assert.match(source, /detectImage\(bytes\)/);
  assert.match(source, /file\.type !== kind\.mime/);
  assert.match(source, /0xff && bytes\[1\] === 0xd8 && bytes\[2\] === 0xff/);
  assert.match(source, /bytes\[0\] === 0x52[\s\S]*?bytes\[11\] === 0x50/);
});

test("admin image publication requires admin role and copies validated bytes to public bucket", async () => {
  const source = await readFile(publishRouteUrl, "utf8");
  const authIndex = source.indexOf("authClient.auth.getUser(token)");
  const roleIndex = source.indexOf('profile?.role !== "admin"');
  const supplierIndex = source.indexOf('.from("suppliers")');
  const launchScopeIndex = source.indexOf('["marketplace_supplier", "restaurant"].includes(supplier.business_type)');
  const downloadIndex = source.indexOf('.from("product-drafts").download(path)');
  const publishIndex = source.indexOf('.from("product-images").upload(publicPath');
  const updateIndex = source.indexOf("storefront_image_url: publicData.publicUrl");
  assert.ok(authIndex >= 0 && roleIndex > authIndex && supplierIndex > roleIndex && launchScopeIndex > supplierIndex && downloadIndex > launchScopeIndex);
  assert.ok(publishIndex > downloadIndex && updateIndex > publishIndex);
  assert.match(source, /supplier.status !== "approved"/);
  assert.match(source, /\["marketplace_supplier", "restaurant"\]\.includes\(supplier.business_type\)/);
  assert.match(source, /validImage\(bytes, mime\)/);
  assert.match(source, /draft_image_path: null/);
  assert.match(source, /لا يعني ذلك نشر المنتج أو تفعيل البيع/);
});

test("admin product list migration exposes only the private draft path to the admin RPC", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /ADD COLUMN IF NOT EXISTS draft_image_path text/i);
  assert.match(sql, /DROP FUNCTION IF EXISTS public\.wisal_admin_list_products\(\)/i);
  assert.match(sql, /p\.draft_image_path/);
  assert.match(sql, /p\.role = 'admin'/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.wisal_admin_list_products\(\) FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.wisal_admin_list_products\(\) TO authenticated/i);
});

test("supplier and admin dashboards connect upload and image moderation actions", async () => {
  const supplier = await readFile(supplierDashboardUrl, "utf8");
  const admin = await readFile(adminDashboardUrl, "utf8");
  const pricing = await readFile(adminPricingUrl, "utf8");
  assert.match(supplier, /\/api\/supplier\/products\/image/);
  assert.match(supplier, /formData\.set\("image", imageFile\)/);
  assert.match(admin, /\/api\/admin\/products\/image/);
  assert.match(admin, /onPublishImage=\{\(\) => publishProductImage\(product\)\}/);
  assert.match(pricing, /اعتماد الصورة ونشرها/);
});

test("supplier signup does not request a privileged profile role and approved supplier ownership authorizes partner actions", async () => {
  const signup = await readFile(new URL("../components/SupplierRegistration.tsx", import.meta.url), "utf8");
  const productApi = await readFile(new URL("../app/api/supplier/products/route.ts", import.meta.url), "utf8");
  const uploadApi = await readFile(uploadRouteUrl, "utf8");
  assert.doesNotMatch(signup, /data:\s*\{\s*role:\s*["']supplier["']/);
  assert.match(productApi, /!\["customer", "supplier"\]\.includes\(profile\.role\)/);
  assert.match(uploadApi, /!\["customer", "supplier"\]\.includes\(profile\.role\)/);
  assert.match(productApi, /supplier\.status !== "approved"/);
  assert.match(uploadApi, /supplier\.status !== "approved"/);
  assert.match(productApi, /\.eq\("user_id", authData\.user\.id\)/);
  assert.match(uploadApi, /\.eq\("user_id", authData\.user\.id\)/);
});
