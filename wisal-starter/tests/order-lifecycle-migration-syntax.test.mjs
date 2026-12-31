import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261231210000_wisal_atomic_order_creation_and_stock_reservation.sql", import.meta.url), "utf8");

test("reservation migration uses a correctly delimited cron DO block", () => {
  assert.match(migration, /do \$\$\s*declare[\s\S]*?end;\s*\$\$;/i);
  assert.doesNotMatch(migration, /do \$\s*declare/i);
});

test("reservation cleanup is bounded and only expires unpaid pending orders", () => {
  assert.match(migration, /where o\.status = 'pending'[\s\S]*?and o\.payment_status = 'unpaid'[\s\S]*?for update skip locked/i);
  assert.match(migration, /p_limit > 500/i);
  assert.match(migration, /cron\.schedule\([\s\S]*?'\*\/5 \* \* \* \*'/i);
});
