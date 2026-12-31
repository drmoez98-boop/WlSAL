import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("../supabase/tests/order-access-fail-closed.sql", import.meta.url),
  "utf8",
);

test("order access SQL guard preserves fail-closed browser access", () => {
  assert.match(sql, /public\.orders/);
  assert.match(sql, /public\.order_items/);
  assert.match(sql, /relrowsecurity/);
  assert.match(sql, /pg_policy/);
  assert.match(sql, /has_table_privilege\('anon'/);
  assert.match(sql, /has_table_privilege\('authenticated'/);
  assert.match(sql, /'SELECT'\).*'INSERT'/s);
});

test("order access SQL guard does not grant browser access or create policies", () => {
  assert.doesNotMatch(sql, /^\s*(?:grant|create\s+policy)\b/im);
});
