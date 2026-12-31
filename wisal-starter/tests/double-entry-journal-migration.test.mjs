import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261231200000_wisal_double_entry_journal_foundation.sql", import.meta.url), "utf8");

test("double-entry journal foundation has a controlled chart of accounts", () => {
  assert.match(migration, /create table if not exists public\.wisal_ledger_accounts/);
  assert.match(migration, /'1000','Tap clearing'/);
  assert.match(migration, /'1100','Supplier payables'/);
  assert.match(migration, /'1200','WISAL operating revenue'/);
  assert.match(migration, /'1300','Delivery partner payables'/);
  assert.match(migration, /'1400','Tax payable'/);
  assert.match(migration, /on conflict \(account_code\) do nothing/);
});

test("posted journals are immutable and private to service role", () => {
  assert.match(migration, /wisal_reject_journal_mutation/);
  assert.match(migration, /before update or delete on public\.wisal_journal_entries/);
  assert.match(migration, /before update or delete on public\.wisal_journal_lines/);
  assert.match(migration, /revoke all on public\.wisal_ledger_accounts,[\s\S]*?from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.wisal_post_balanced_journal[\s\S]*?to service_role/);
});

test("posting RPC rejects unbalanced, malformed, duplicate, and non-captured journals", () => {
  assert.match(migration, /v_intent\.status not in \('captured','partially_refunded','refunded','disputed'\)/);
  assert.match(migration, /v_debits <> v_credits/);
  assert.match(migration, /v_debits <> p_total_minor/);
  assert.match(migration, /Duplicate account codes are not allowed/);
  assert.match(migration, /Unknown or inactive ledger account/);
  assert.match(migration, /Journal idempotency key was reused with different lines/);
});

test("journal migration does not add a percentage commission or enable launch flags", () => {
  assert.doesNotMatch(migration, /commission_percent|commission_rate|3%|10%|15%/);
  assert.doesNotMatch(migration, /WISAL_LAUNCH_APPROVED\s*=/);
  assert.doesNotMatch(migration, /WISAL_ORDER_INTAKE_ENABLED\s*=/);
});
