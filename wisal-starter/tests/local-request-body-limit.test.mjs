import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routeUrl = new URL("../app/api/local-order-requests/route.ts", import.meta.url);

test("local request intake enforces the body limit even without a Content-Length header", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /const MAX_REQUEST_BODY_BYTES = 16_384/);
  assert.match(source, /Number\.isFinite\(contentLength\)/);
  assert.match(source, /request\.body\?\.getReader\(\)/);
  assert.match(source, /totalBytes \+= value\.byteLength/);
  assert.match(source, /totalBytes > MAX_REQUEST_BODY_BYTES/);
  assert.match(source, /reader\.cancel\(\)/);
  assert.match(source, /new TextDecoder\("utf-8", \{ fatal: true \}\)\.decode\(bodyBytes\)/);
  assert.doesNotMatch(source, /await request\.json\(\)/, "unbounded request.json() must not be used");
});
