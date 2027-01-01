import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("restaurant and marketplace occupy equal homepage columns at every breakpoint", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const rules = [...css.matchAll(/\.service-grid(?:[^{}]*)\{([^{}]*)\}/g)]
    .map((match) => match[1])
    .filter((body) => body.includes("grid-template-columns"));

  assert.ok(rules.length >= 2, "base and responsive service-grid rules must exist");
  for (const body of rules) {
    assert.match(body, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    assert.doesNotMatch(body, /repeat\(3,/);
  }
});
