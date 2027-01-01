import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/homepage-tuning.css", import.meta.url), "utf8");
const nearby = readFileSync(new URL("../app/nearby/page.tsx", import.meta.url), "utf8");
const localRequestRoute = readFileSync(new URL("../app/api/local-order-requests/route.ts", import.meta.url), "utf8");

test("homepage launch panels contain restaurants and marketplace only, in the approved order", () => {
  const servicesMatch = page.match(/const services=\[([\s\S]*?)\n\];/);
  assert.ok(servicesMatch, "homepage services declaration must exist");
  const services = servicesMatch[1];
  const expected = ["المطاعم والوجبات", "السوق الإلكتروني"];
  const positions = expected.map((label) => services.indexOf(label));
  assert.ok(positions.every((position) => position >= 0), "both launch services must exist");
  assert.deepEqual([...positions].sort((a, b) => a - b), positions, "restaurants must precede marketplace in RTL source order");
  assert.equal((services.match(/view:\s*"/g) ?? []).length, 2, "only two independent service panels may be shown");
  assert.doesNotMatch(services, /بقالة|مقاه|كافيه|cafe|grocery/i, "deferred grocery and cafes must not return to homepage services");
  assert.doesNotMatch(page.match(/type View=[^;]+;/)?.[0] ?? "", /grocery|cafe/i, "deferred services must not be customer navigation views");
});

test("homepage service area allocates equal columns to its two launch panels", () => {
  const serviceGridRules = css.match(/\.service-grid\{[^}]*\}/g) ?? [];
  assert.ok(serviceGridRules.length >= 2, "desktop and mobile service grid rules must exist");
  assert.ok(serviceGridRules.every((rule) => /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(rule)), "every responsive service grid must split equally into two panels");
});

test("standalone grocery is excluded from local customer request intake", () => {
  assert.doesNotMatch(nearby, /grocery|بقالة/i, "customer request page must not offer a grocery service choice");
  assert.match(localRequestRoute, /\["restaurant", "other"\]/, "server intake accepts only restaurant or generic other requests");
  assert.doesNotMatch(localRequestRoute, /grocery/i, "server intake must reject the deferred grocery request type");
});
