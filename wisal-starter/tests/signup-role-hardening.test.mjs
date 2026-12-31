import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrations = new URL("../supabase/migrations/", import.meta.url);

test("public signup always creates a customer profile regardless of submitted metadata", async () => {
  const sql = await readFile(
    new URL("20261231130000_force_customer_role_on_signup.sql", migrations),
    "utf8"
  );

  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.handle_new_user\(\)/i);
  assert.match(sql, /SECURITY DEFINER/i);
  assert.match(sql, /SET search_path = ''/i);
  assert.match(sql, /INSERT INTO public\.profiles \(id, role\)[\s\S]*VALUES \(NEW\.id, 'customer'\)/i);
  assert.match(sql, /ON CONFLICT \(id\) DO NOTHING/i);
  assert.doesNotMatch(sql, /raw_user_meta_data|NEW\.raw_user_meta_data|WHEN\s+.*role/i);
  assert.doesNotMatch(sql, /'supplier'|'admin'/i);
});
