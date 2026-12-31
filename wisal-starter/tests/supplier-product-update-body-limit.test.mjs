import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routeUrl = new URL("../app/api/supplier/products/update/route.ts", import.meta.url);

test("supplier product update bounds declared and streamed request bodies", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /const MAX_BODY_BYTES = 16_384/);
  assert.match(source, /async function readLimitedJson\(request: NextRequest\)/);
  assert.ok(source.includes("declaredLength && /^\\d+$/.test"));
  assert.match(source, /content-length/);
  assert.match(source, /request\.body\?\.getReader\(\)/);
  assert.match(source, /totalBytes \+= value\.byteLength/);
  assert.match(source, /totalBytes > MAX_BODY_BYTES/);
  assert.match(source, /reader\.cancel\(/);
  assert.match(source, /body === "too_large"/);
  assert.match(source, /return fail\("حجم بيانات المنتج أكبر من المسموح\.", 413\)/);
  assert.doesNotMatch(source, /request\.json\(\)/);
});

test("supplier product update rejects invalid UTF-8 and malformed JSON without privileged writes", async () => {
  const source = await readFile(routeUrl, "utf8");
  assert.match(source, /new TextDecoder\("utf-8", \{ fatal: true \}\)/);
  assert.match(source, /return JSON\.parse\(/);
  assert.ok(source.indexOf("readLimitedJson(request)") < source.indexOf("createSupabaseAdminClient()"));
});
