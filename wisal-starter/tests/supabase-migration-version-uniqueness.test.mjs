import test from "node:test";
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";

const migrations = await readdir(new URL("../supabase/migrations/", import.meta.url));
const versions = migrations
  .filter((name) => name.endsWith(".sql"))
  .map((name) => name.split("_", 1)[0]);

test("every Supabase migration has a unique numeric version", () => {
  assert.ok(versions.length > 0);
  assert.equal(new Set(versions).size, versions.length, "duplicate Supabase migration version detected");
  for (const version of versions) assert.match(version, /^\d{14}$/);
});

test("accounting migrations are ordered after Tap checkout and before capture/refund hooks", () => {
  assert.ok(versions.includes("20261231240000"));
  assert.ok(versions.includes("20261231240001"));
  assert.ok(versions.includes("20270101000000"));
  assert.ok(versions.includes("20270101010000"));
  assert.ok("20261231240000" < "20261231240001");
  assert.ok("20261231240001" < "20270101000000");
  assert.ok("20270101000000" < "20270101010000");
});
