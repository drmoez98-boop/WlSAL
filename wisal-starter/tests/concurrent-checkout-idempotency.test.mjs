import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20261231235900_wisal_concurrent_checkout_idempotency.sql", import.meta.url),
  "utf8",
);

test("concurrent checkout retry returns the first committed order", () => {
  assert.match(migration, /rename to wisal_create_order_atomic_impl/i);
  assert.match(migration, /when unique_violation then/i);
  assert.match(migration, /where o\.customer_id = p_customer_id[\s\S]*and o\.checkout_request_key = p_request_key/i);
  assert.match(migration, /if v_order_id is not null then\s+return v_order_id/i);
  assert.match(migration, /preserve unrelated unique-constraint failures/i);
});

test("checkout implementation and wrapper remain server-only", () => {
  assert.match(migration, /revoke all on function public\.wisal_create_order_atomic_impl[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /revoke all on function public\.wisal_create_order_atomic\([\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.wisal_create_order_atomic[\s\S]*to service_role/i);
  assert.match(migration, /security invoker/i);
  assert.match(migration, /set search_path = ''/i);
});
