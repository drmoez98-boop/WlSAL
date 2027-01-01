import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20270101100000_index_order_cost_snapshot_foreign_keys.sql", import.meta.url);
const integrationUrl = new URL("./order-cost-snapshot-indexes-integration.sql", import.meta.url);
const runnerUrl = new URL("../scripts/run-concurrency-integration.sh", import.meta.url);

test("private order cost snapshot indexes cover every non-primary foreign key", async () => {
  const migration = await readFile(migrationUrl, "utf8");
  for (const [name, column] of [
    ["wisal_order_item_cost_snapshots_order_id_idx", "order_id"],
    ["wisal_order_item_cost_snapshots_product_id_idx", "product_id"],
    ["wisal_order_item_cost_snapshots_supplier_id_idx", "supplier_id"],
  ]) {
    assert.match(migration, new RegExp("create index if not exists " + name));
    assert.match(migration, new RegExp("on public\\.wisal_order_item_cost_snapshots\\(" + column + "\\)"));
  }
  const integration = await readFile(integrationUrl, "utf8");
  assert.match(integration, /to_regclass/);
  assert.match(integration, /Missing order cost snapshot indexes/);
  const runner = await readFile(runnerUrl, "utf8");
  assert.match(runner, /20270101100000_index_order_cost_snapshot_foreign_keys\.sql/);
  assert.match(runner, /order-cost-snapshot-indexes-integration\.sql/);
});
