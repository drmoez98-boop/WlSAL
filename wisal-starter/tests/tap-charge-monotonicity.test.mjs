import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("CI applies the monotonic Tap charge state migration before refund tests", async () => {
  const script = await readFile(new URL("../scripts/run-concurrency-integration.sh", import.meta.url), "utf8");
  const migration = await readFile(new URL("../supabase/migrations/20270101050000_wisal_tap_charge_monotonicity.sql", import.meta.url), "utf8");
  const integration = await readFile(new URL("./finance-journal-refund-integration.sql", import.meta.url), "utf8");
  assert.match(script, /20270101050000_wisal_tap_charge_monotonicity\.sql/);
  assert.match(migration, /rename to wisal_apply_tap_charge_event_v1/);
  assert.match(migration, /v_intent\.status in \('captured','partially_refunded','refunded','disputed'\)/);
  assert.match(migration, /p_provider_status <> 'CAPTURED'/);
  assert.match(migration, /ignored_stale/);
  assert.match(migration, /p_provider_status is null/);
  assert.match(migration, /p_currency is distinct from 'SAR'/);
  assert.match(migration, /revoke all on function public\.wisal_apply_tap_charge_event_v1[\s\S]*service_role/);
  assert.match(integration, /ci-capture-after-shipped-001/);
  assert.match(integration, /ci-stale-failed-001/);
  assert.match(integration, /ci-capture-after-partial-001/);
  assert.match(integration, /ci-capture-after-full-001/);
  assert.match(migration, /payment_intent_status','disputed'/);
  assert.match(integration, /ci-cancelled-late-capture-01/);
  assert.match(integration, /Late capture on cancelled order did not mark payment intent disputed/);
});
