import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261231100000_validate_supplier_status_rpc.sql", import.meta.url),
  "utf8",
);

test("admin supplier status RPC rejects NULL and unsupported statuses", () => {
  assert.match(migration, /p_status\s+IS\s+NULL\s+OR\s+p_status\s+NOT\s+IN\s*\('pending',\s*'approved',\s*'rejected'\)/i);
});

test("supplier status RPC keeps admin authorization and least-privilege grants", () => {
  assert.match(migration, /auth\.uid\(\)\s+IS\s+NULL/i);
  assert.match(migration, /role\s*=\s*'admin'/i);
  assert.match(migration, /REVOKE\s+ALL\s+ON\s+FUNCTION[\s\S]*FROM\s+PUBLIC,\s*anon/i);
  assert.match(migration, /GRANT\s+EXECUTE\s+ON\s+FUNCTION[\s\S]*TO\s+authenticated/i);
});
