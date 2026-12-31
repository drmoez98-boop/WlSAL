import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrations = new URL("../supabase/migrations/", import.meta.url);

async function migration(name) {
  return readFile(new URL(name, migrations), "utf8");
}

test("profile role and supplier approval changes are guarded against self-escalation", async () => {
  const sql = await migration("20261228043403_prevent_supplier_self_approval_and_role_escalation.sql");

  assert.match(sql, /BEFORE UPDATE OF role ON public\.profiles/i);
  assert.match(sql, /BEFORE UPDATE OF status ON public\.suppliers/i);
  assert.match(sql, /p\.id = auth\.uid\(\)[\s\S]*p\.role = 'admin'/i);
  assert.match(sql, /Only a WISAL administrator can change account roles/i);
  assert.match(sql, /Only a WISAL administrator can change supplier approval status/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.prevent_profile_role_escalation\(\) FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.prevent_supplier_self_approval\(\) FROM PUBLIC, anon, authenticated/i);
});

test("local request intake remains inquiry-only and denies direct browser writes", async () => {
  const sql = await migration("20261231030842_local_order_request_intake.sql");

  assert.match(sql, /enable row level security/i);
  assert.match(sql, /revoke all on public\.local_order_requests from authenticated/i);
  assert.match(sql, /grant select on public\.local_order_requests to authenticated/i);
  assert.match(sql, /create policy "Customers can read own local order requests"/i);
  assert.match(sql, /create policy "WISAL admins can read local order requests"/i);
  assert.match(sql, /intake only, not a paid order or courier dispatch/i);
  assert.doesNotMatch(sql, /create policy[\s\S]{0,300}for insert to authenticated/i);
  assert.doesNotMatch(sql, /create policy[\s\S]{0,300}for update to authenticated/i);
});

test("customer reads cannot expose internal local-request notes", async () => {
  const sql = await migration("20261231032331_restrict_local_request_customer_visible_columns.sql");

  assert.match(sql, /revoke select on table public\.local_order_requests from authenticated/i);
  assert.match(sql, /grant select \([\s\S]*status[\s\S]*created_at[\s\S]*updated_at\)/i);
  assert.doesNotMatch(sql, /admin_notes/i);
});
