import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20270101090000_restrict_authenticated_raw_product_columns.sql", import.meta.url),
  "utf8",
);

test("authenticated users cannot read raw supplier identity or internal product fields", () => {
  assert.match(
    migration,
    /revoke\s+select\s*\(\s*supplier_id\s*,\s*name\s*,\s*description\s*,\s*price\s*,\s*image_url\s*\)\s*on\s+table\s+public\.products\s+from\s+authenticated/i,
  );
});

test("authenticated users cannot insert raw supplier-owned product fields directly", () => {
  assert.match(
    migration,
    /revoke\s+insert\s*\(\s*category_id\s*,\s*description\s*,\s*image_url\s*,\s*is_active\s*,\s*name\s*,\s*price\s*,\s*stock\s*,\s*supplier_id\s*\)\s*on\s+table\s+public\.products\s+from\s+authenticated/i,
  );
});

test("raw product ACL restriction is limited to authenticated browser access", () => {
  assert.match(migration, /from\s+authenticated/i);
  assert.match(
    migration,
    /revoke\s+select\s*,\s*insert\s+on\s+table\s+public\.products\s+from\s+authenticated/i,
  );
  assert.match(
    migration,
    /grant\s+select\s*\(\s*id\s*,\s*category_id\s*,\s*customer_price\s*,\s*stock\s*,\s*storefront_name\s*,\s*storefront_description\s*,\s*storefront_image_url\s*,\s*is_active\s*,\s*created_at\s*\)\s*on\s+table\s+public\.products\s+to\s+authenticated/i,
  );
  const grantedColumns = migration.match(
    /grant\s+select\s*\(([^)]*)\)\s*on\s+table\s+public\.products\s+to\s+authenticated/i,
  )?.[1].split(",").map((column) => column.trim().toLowerCase()) ?? [];
  for (const forbiddenColumn of ["supplier_id", "name", "description", "price", "image_url"]) {
    assert.equal(grantedColumns.includes(forbiddenColumn), false, `unexpected raw column grant: ${forbiddenColumn}`);
  }
  assert.match(migration, /privacy-safe storefront view/i);
});
