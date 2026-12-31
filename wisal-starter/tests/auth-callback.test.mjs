import test from "node:test";
import assert from "node:assert/strict";
import { getAuthCallbackPath } from "../lib/auth-callback.mjs";

test("allows only known same-origin application callback paths", () => {
  for (const path of ["/", "/admin", "/supplier", "/account", "/nearby"]) {
    assert.equal(getAuthCallbackPath(path), path);
  }
});

test("rejects arbitrary, malformed, and external callback destinations", () => {
  const unsafeOrUnexpected = [
    null,
    undefined,
    "",
    "/admin/",
    "/admin?next=https://evil.example",
    "/account?redirect=https://evil.example",
    "/not-a-route",
    "https://evil.example",
    "//evil.example",
    "\\\\evil.example",
    "%2F%2Fevil.example",
  ];
  for (const destination of unsafeOrUnexpected) {
    assert.equal(getAuthCallbackPath(destination), "/");
  }
});
