import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL(
  "../supabase/migrations/20261231140000_secure_product_image_storage.sql",
  import.meta.url
);

test("product draft images are private and restricted to approved supplier uploads", async () => {
  const sql = await readFile(migrationUrl, "utf8");

  assert.match(sql, /'product-drafts'[\s\S]*?false[\s\S]*?5242880/i);
  assert.match(sql, /'image\/jpeg'[\s\S]*?'image\/png'[\s\S]*?'image\/webp'/i);
  assert.match(sql, /for insert[\s\S]*?to authenticated[\s\S]*?bucket_id = 'product-drafts'/i);
  assert.match(sql, /s\.id::text = \(storage\.foldername\(name\)\)\[1\]/i);
  assert.match(sql, /s\.user_id = \(select auth\.uid\(\)\)[\s\S]*?s\.status = 'approved'/i);
  assert.match(sql, /s\.business_type in \('marketplace_supplier', 'restaurant', 'grocery'\)/i);
});

test("draft images are private to their supplier and WISAL admins", async () => {
  const sql = await readFile(migrationUrl, "utf8");

  assert.match(sql, /"WISAL suppliers read own draft product images"[\s\S]*?for select[\s\S]*?bucket_id = 'product-drafts'/i);
  assert.match(sql, /p\.id = \(select auth\.uid\(\)\)[\s\S]*?p\.role = 'admin'/i);
  assert.match(sql, /"WISAL suppliers delete own draft product images"[\s\S]*?for delete/i);
});

test("published images are publicly readable but not browser-writable", async () => {
  const sql = await readFile(migrationUrl, "utf8");

  assert.match(sql, /'product-images'[\s\S]*?true[\s\S]*?5242880/i);
  assert.match(sql, /"WISAL customers read published product images"[\s\S]*?for select[\s\S]*?to anon, authenticated[\s\S]*?bucket_id = 'product-images'/i);
  assert.match(sql, /Intentionally no browser INSERT, UPDATE, or DELETE policy for product-images/i);
  assert.doesNotMatch(sql, /create policy[\s\S]{0,300}on storage\.objects[\s\S]{0,100}for (?:insert|update|delete)[\s\S]{0,100}bucket_id = 'product-images'/i);
});

test("deferred grocery partners cannot upload or update draft product images and admin access stays folder-scoped", async () => {
  const sql = await readFile(
    new URL("../supabase/migrations/20270101110000_restrict_grocery_draft_image_access.sql", import.meta.url),
    "utf8",
  );
  assert.ok(sql.includes("FOR INSERT"));
  assert.ok(sql.includes("FOR UPDATE"));
  assert.ok(sql.includes("business_type IN ('marketplace_supplier', 'restaurant')"));
  assert.ok(sql.includes("s.user_id = (SELECT auth.uid())"));
  assert.ok(sql.includes("p.role = 'admin'"));
  assert.doesNotMatch(sql, /business_type IN \([^)]*grocery/i);
  assert.match(sql, /s\.id::text = \(storage\.foldername\(name\)\)\[1\][\s\S]*?s\.business_type IN \('marketplace_supplier', 'restaurant'\)[\s\S]*?p\.role = 'admin'/i);
});

test("legacy grocery suppliers and orphaned folders cannot be deleted through draft-image storage policies", async () => {
  const sql = await readFile(
    new URL("../supabase/migrations/20270101130000_restrict_grocery_draft_image_deletes.sql", import.meta.url),
    "utf8",
  );
  assert.match(sql, /DROP POLICY IF EXISTS "WISAL suppliers delete own draft product images"/i);
  assert.match(sql, /ON storage\.objects[\s\S]*?FOR DELETE[\s\S]*?TO authenticated/i);
  assert.match(sql, /s\.status = 'approved'/i);
  assert.match(sql, /s\.business_type IN \('marketplace_supplier', 'restaurant'\)/i);
  assert.match(sql, /p\.role = 'admin'/i);
  assert.match(sql, /s\.id::text = \(storage\.foldername\(name\)\)\[1\][\s\S]*?s\.business_type IN \('marketplace_supplier', 'restaurant'\)[\s\S]*?p\.role = 'admin'/i);
});

test("draft-image reads, including administrator moderation reads, are restricted to approved launch partner folders", async () => {
  const sql = await readFile(
    new URL("../supabase/migrations/20270101150000_restrict_draft_image_reads.sql", import.meta.url),
    "utf8",
  );
  assert.match(sql, /DROP POLICY IF EXISTS "WISAL suppliers read own draft product images"/i);
  assert.match(sql, /ON storage\\.objects[\\s\\S]*?FOR SELECT[\\s\\S]*?TO authenticated/i);
  assert.match(sql, /bucket_id = 'product-drafts'/i);
  assert.match(sql, /s\\.status = 'approved'/i);
  assert.match(sql, /s\\.business_type IN \\('marketplace_supplier', 'restaurant'\\)/i);
  assert.match(sql, /s\\.id::text = \\(storage\\.foldername\\(name\\)\\)\\[1\\]/i);
  assert.match(sql, /s\\.user_id = \\(SELECT auth\\.uid\\(\\)\\)/i);
  assert.match(sql, /p\\.role = 'admin'/i);
  assert.doesNotMatch(sql, /business_type IN \\([^)]*grocery/i);
});
