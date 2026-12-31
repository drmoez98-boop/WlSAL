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
    const expectedActions = [
    'onClick={()=>go("suppliers")}',
    'onClick={()=>go("market")}',
    'onClick={()=>go("how")}',
  ];
  for (let i = 0; i < labels.length; i += 1) {
    assert.ok(page.includes(expectedActions[i]), `missing action for ${labels[i]}`);
    assert.ok(page.includes(labels[i]));
  }
  assert.ok(page.includes("how-availability-note"));
  assert.ok(page.includes("انتقل إلى بوابة الموردين"));
  assert.ok(page.includes("تصفح السوق الإلكتروني"));
  }
  assert.ok(css.includes(".home-how-title button{"));
  assert.ok(css.includes(".home-how-title button:focus-visible"));
});
