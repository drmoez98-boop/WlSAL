import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("CI runs the sandbox journal and refund migrations only against disposable PostgreSQL", async () => {
  const script = await readFile(new URL("../scripts/run-concurrency-integration.sh", import.meta.url), "utf8");
  const integration = await readFile(new URL("./finance-journal-refund-integration.sql", import.meta.url), "utf8");
  assert.match(script, /20261231240001_wisal_double_entry_journal_foundation\.sql/);
  assert.match(script, /20270101000000_wisal_tap_capture_double_entry_posting\.sql/);
  assert.match(script, /20270101010000_wisal_tap_refund_workflow\.sql/);
  assert.match(script, /20270101023132_wisal_refund_state_monotonicity_guard\.sql/);
  assert.match(script, /finance-journal-refund-integration\.sql/);
  assert.match(integration, /wisal_apply_tap_charge_event/);
  assert.match(integration, /wisal_reserve_tap_refund/);
  assert.match(integration, /wisal_apply_tap_refund_event/);
  assert.match(integration, /Expected over-refund reservation to fail/);
  assert.match(integration, /Expected unbalanced journal to fail/);
  assert.match(integration, /Expected immutable journal entry rejection/);
  assert.match(integration, /Expected completed refund state to be immutable/);
  assert.match(integration, /Expected refund amount snapshot to be immutable/);
});
