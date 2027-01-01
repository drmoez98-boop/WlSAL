import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");

test("homepage service cards keep the approved WISAL order and exclude cafes", () => {
  const servicesMatch = page.match(/const services=\[([\s\S]*?)\n\];/);
  assert.ok(servicesMatch, "homepage services declaration must exist");
  const services = servicesMatch[1];
  const expected = [
    "المطاعم والوجبات",
    "السوق الإلكتروني",
      ];
  const positions = expected.map((label) => services.indexOf(label));
  assert.ok(positions.every((position) => position >= 0), "both launch services must exist");
  assert.deepEqual([...positions].sort((a, b) => a - b), positions, "service cards must keep the approved order");
  assert.doesNotMatch(services, /بقالة|grocery|مقاه|كافيه|cafe/i, "deferred grocery and cafes must not return to homepage services");
  assert.doesNotMatch(page.match(/type View=[^;]+;/)?.[0] ?? "", /grocery|cafe/i, "deferred grocery and cafes must not be customer navigation views");
});
