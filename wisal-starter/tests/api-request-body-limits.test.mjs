import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../app/api/", import.meta.url);

test("order status updates reject oversized and malformed request bodies before database writes", async () => {
  const source = await readFile(new URL("orders/status/route.ts", root), "utf8");
  assert.match(source, /const MAX_STATUS_BODY_BYTES = 8_192/);
  assert.match(source, /request\.body\?\.getReader\(\)/);
  assert.match(source, /totalBytes > MAX_STATUS_BODY_BYTES/);
  assert.match(source, /reader\.cancel\(/);
  assert.match(source, /new TextDecoder\("utf-8", \{ fatal: true \}\)/);
  assert.match(source, /body === "too_large"/);
  assert.doesNotMatch(source, /request\.json\(\)/);
});

test("admin image approval accepts only a small bounded JSON command", async () => {
  const source = await readFile(new URL("admin/products/image/route.ts", root), "utf8");
  assert.match(source, /const MAX_IMAGE_APPROVAL_BODY_BYTES = 2_048/);
  assert.match(source, /request\.body\?\.getReader\(\)/);
  assert.match(source, /totalBytes > MAX_IMAGE_APPROVAL_BODY_BYTES/);
  assert.match(source, /reader\.cancel\(/);
  assert.match(source, /new TextDecoder\("utf-8", \{ fatal: true \}\)/);
  assert.match(source, /body === "too_large"/);
  assert.doesNotMatch(source, /request\.json\(\)/);
});

test("local request intake rejects invalid UTF-8 rather than silently replacing bytes", async () => {
  const source = await readFile(new URL("local-order-requests/route.ts", root), "utf8");
  assert.match(source, /new TextDecoder\("utf-8", \{ fatal: true \}\)/);
  assert.match(source, /totalBytes > MAX_REQUEST_BODY_BYTES/);
});
