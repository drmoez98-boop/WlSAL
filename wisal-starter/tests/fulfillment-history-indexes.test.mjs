import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20270101040000_index_fulfillment_history_foreign_keys.sql", import.meta.url);
const integrationUrl = new URL("./fulfillment-history-indexes-integration.sql", import.meta.url);
const runnerUrl = new URL("../scripts/run-concurrency-integration.sh", import.meta.url);

test("private fulfillment audit history indexes every foreign-key lookup", async () => {
  const migration = await readFile(migrationUrl, "utf8");
  for (const [name, column] of [
    ["order_item_fulfillment_history_order_id_idx", "order_id"],
    ["order_item_fulfillment_history_supplier_id_idx", "supplier_id"],
    ["order_item_fulfillment_history_actor_user_id_idx", "actor_user_id"],
  ]) {
    assert.match(migration, new RegExp("create index if not exists " + name));
    assert.match(migration, new RegExp("on public\\.order_item_fulfillment_history\\(" + column + "\\)"));
  }
  const runner = await readFile(runnerUrl, "utf8");
  assert.match(runner, /20270101040000_index_fulfillment_history_foreign_keys\.sql/);
  assert.match(runner, /fulfillment-history-indexes-integration\.sql/);
  const integration = await readFile(integrationUrl, "utf8");
  assert.match(integration, /to_regclass/);
  assert.match(integration, /Missing fulfillment history indexes/);
});
