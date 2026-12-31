import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const accountPage = readFileSync(new URL("../app/account/page.tsx", import.meta.url), "utf8");
const callbackRoute = readFileSync(new URL("../app/auth/callback/route.ts", import.meta.url), "utf8");

test("customer account accepts only customer profiles before continuing", () => {
  assert.match(accountPage, /profile\?\.role !== "customer"/);
  assert.match(accountPage, /await client\.auth\.signOut\(\)/);
  assert.match(accountPage, /data: \{ role: "customer" \}/);
});

test("customer signup and password recovery use the safe callback flow", () => {
  assert.match(accountPage, /next=\/nearby/);
  assert.match(accountPage, /next=\/account&flow=recovery/);
  assert.match(accountPage, /recoveryReady/);
  assert.match(callbackRoute, /next === "\/account" && searchParams\.get\("flow"\) === "recovery"/);
  assert.match(callbackRoute, /destination\.searchParams\.set\("recovery", "1"\)/);
});

test("password reset form does not require the email field after recovery callback", () => {
  assert.match(accountPage, /mode !== "recovery" \|\| !recoveryReady/);
});
