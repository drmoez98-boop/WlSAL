import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20261231010000_restrict_legacy_cafe_database_flows.sql", import.meta.url);

test("database blocks new cafe partner registrations while preserving legacy rows", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /DROP POLICY IF EXISTS "Users can insert own supplier record"/);
  assert.match(sql, /business_type IN \('marketplace_supplier', 'restaurant', 'grocery'\)/);
  assert.match(sql, /DROP POLICY IF EXISTS "Approved suppliers submit products"/);
  assert.match(sql, /s\.business_type IN \('marketplace_supplier', 'restaurant', 'grocery'\)/);
  assert.doesNotMatch(sql, /DELETE\s+FROM\s+public\.suppliers/i);
});
