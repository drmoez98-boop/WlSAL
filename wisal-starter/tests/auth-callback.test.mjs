import test from "node:test";
import assert from "node:assert/strict";
import { getAuthCallbackPath } from "../lib/auth-callback.mjs";

test("allows the exact admin callback path", () => {
  assert.equal(getAuthCallbackPath("/admin"), "/admin");
});

test("allows no other callback destination", () => {
  const unsafeOrUnexpected = [
    null,
    undefined,
    "",
    "/",
    "/admin/",
    "/admin?next=https://evil.example",
    "https://evil.example",
    "//evil.example",
    "\\\\evil.example",
    "%2F%2Fevil.example",
  ];
  for (const destination of unsafeOrUnexpected) {
    assert.equal(getAuthCallbackPath(destination), "/supplier", String(destination));
  }
});
