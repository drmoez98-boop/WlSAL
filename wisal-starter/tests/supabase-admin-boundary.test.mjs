import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const adminClientUrl = new URL("../lib/supabase-admin.ts", import.meta.url);

test("Supabase service-role client is restricted to server-only code", async () => {
  const source = await readFile(adminClientUrl, "utf8");
  assert.match(source, /^import ["']server-only["'];/);
  assert.match(source, /process\.env\.SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(source, /NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY/);
});
