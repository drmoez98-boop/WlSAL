import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const componentUrl = new URL("../components/SupplierRegistration.tsx", import.meta.url);

test("supplier registration session redirect effect tracks the Next.js router", async () => {
  const source = await readFile(componentUrl, "utf8");
  assert.match(source, /router\.replace\("\/supplier\/dashboard"\)/);
  assert.match(source, /\}, \[router\]\);/);
});
