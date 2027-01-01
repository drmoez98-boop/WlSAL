import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/homepage-tuning.css", import.meta.url), "utf8");

test("homepage launch panels contain restaurants and marketplace only, in the approved order", () => {
  const servicesMatch = page.match(/const services=\\[([\\s\\S]*?)\\n\\];/);
  assert.ok(servicesMatch, "homepage services declaration must exist");
  const services = servicesMatch[1];
  const expected = ["المطاعم والوجبات", "السوق الإلكتروني"];
  const positions = expected.map((label) => services.indexOf(label));
  assert.ok(positions.every((position) => position >= 0), "both launch services must exist");
  assert.deepEqual([...positions].sort((a, b) => a - b), positions, "restaurants must precede marketplace in RTL source order");
  assert.equal((services.match(/view:\\s*"/g) ?? []).length, 2, "only two independent service panels may be shown");
  assert.doesNotMatch(services, /بقالة|مقاه|كافيه|cafe|grocery/i, "deferred grocery and cafes must not return to homepage services");
  assert.doesNotMatch(page.match(/type View=[^;]+;/)?.[0] ?? "", /grocery|cafe/i, "deferred services must not be customer navigation views");
});

test("homepage service area allocates equal columns to its two launch panels", () => {
  assert.match(css, /\\.service-grid\\{grid-template-columns:repeat\\(2,minmax\\(0,1fr\\)\\)/, "desktop service grid must have two equal columns");
  assert.match(css, /\\.service-grid\\{grid-template-columns:repeat\\(2,minmax\\(0,1fr\\)\\)/, "mobile service grid must have two equal columns");
});
