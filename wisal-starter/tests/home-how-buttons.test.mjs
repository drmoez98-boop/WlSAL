import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("homepage how-it-works steps are real accessible buttons", () => {
  const labels = [
    "١ المورد ينضم",
    "٢ العميل يتصفح",
    "٣ وِصال ينظم العملية",
  ];
  for (const label of labels) {
    assert.match(page, new RegExp(`<button[^>]*onClick=\\{\\(\\)=>go\\("how"\\)\\}[^>]*>${label}</button>`));
  }
  assert.ok(css.includes(".home-how-title button{"));
  assert.ok(css.includes(".home-how-title button:focus-visible"));
});
