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

test("supplier product and admin local-request JSON parsers enforce bounded strict UTF-8", async () => {
  const supplier = await readFile(new URL("supplier/products/route.ts", root), "utf8");
  const adminRequests = await readFile(new URL("admin/local-order-requests/route.ts", root), "utf8");
  for (const source of [supplier, adminRequests]) {
    assert.match(source, /declaredLength && \/\^\\d\+\$\//);
    assert.match(source, /request\.body\?\.getReader\(\)/);
    assert.match(source, /reader\.cancel\(/);
    assert.match(source, /new TextDecoder\("utf-8", \{ fatal: true \}\)/);
    assert.doesNotMatch(source, /request\.json\(\)/);
  }
});

test("order creation parser rejects malformed UTF-8 and bounds streamed bytes", async () => {
  const source = await readFile(new URL("orders/route.ts", root), "utf8");
  assert.match(source, /size > maxBytes/);
  assert.match(source, /reader\.cancel\(/);
  assert.match(source, /new TextDecoder\("utf-8", \{ fatal: true \}\)/);
  assert.doesNotMatch(source, /request\.json\(\)/);
});


test("supplier image multipart parser bounds the streamed request before FormData allocation", async () => {
  const source = await readFile(new URL("supplier/products/image/route.ts", root), "utf8");
  assert.match(source, /MAX_MULTIPART_BODY_BYTES = MAX_IMAGE_BYTES \+ 64 \* 1024/);
  assert.match(source, /request\.body\?\.getReader\(\)/);
  assert.match(source, /totalBytes > MAX_MULTIPART_BODY_BYTES/);
  assert.match(source, /reader\.cancel\(/);
  assert.match(source, /new Response\(bytes, \{ headers: \{ "content-type": contentType \} \}\)\.formData\(\)/);
  assert.doesNotMatch(source, /await request\.formData\(\)/);
});

test("Tap checkout remains hard-disabled until server-side delivery and tax pricing is complete", async () => {
  const source = await readFile(new URL("payments/tap/checkout/route.ts", root), "utf8");
  assert.match(source, /function checkoutPricingReady\(\): boolean\s*\{\s*return false;/);
  assert.match(source, /if \(!checkoutPricingReady\(\)\)\s*\{[\s\S]*?return fail\([\s\S]*?, 503\);/);
  assert.ok(source.indexOf("if (!checkoutPricingReady())") < source.indexOf("getTapSandboxConfig()"));
});

test("Tap sandbox checkout bounds streamed bytes and rejects malformed UTF-8 before JSON parsing", async () => {
  const source = await readFile(new URL("payments/tap/checkout/route.ts", root), "utf8");
  assert.match(source, /const MAX_BODY_BYTES = 8192/);
  assert.match(source, /request\.body\?\.getReader\(\)/);
  assert.match(source, /totalBytes > MAX_BODY_BYTES/);
  assert.match(source, /reader\.cancel\(/);
  assert.match(source, /new TextDecoder\("utf-8", \{ fatal: true \}\)/);
  assert.doesNotMatch(source, /request\.text\(\)/);
});


test("customer order intake stays hard-locked even if deployment flags are accidentally enabled", async () => {
  const source = await readFile(new URL("orders/route.ts", root), "utf8");
  assert.match(source, /function orderIntakeReady\(\): boolean\s*\{\s*return false;/);
  assert.match(source, /orderIntakeReady\(\)\s*&&[\s\S]*WISAL_LAUNCH_APPROVED/);
  assert.ok(source.indexOf("if (!CUSTOMER_ORDER_INTAKE_ENABLED)") < source.indexOf("const auth = await authenticate(request)"));
  assert.match(source, /إنشاء الطلبات متوقف حتى اكتمال الاعتماد القانوني والتشغيلي والتسعير والدفع/);
});


test("local service request intake stays hard-locked if deployment flags are accidentally enabled", async () => {
  const source = await readFile(new URL("local-order-requests/route.ts", root), "utf8");
  assert.match(source, /function localRequestIntakeReady\(\): boolean\s*\{\s*return false;/);
  assert.match(source, /localRequestIntakeReady\(\)\s*&&[\s\S]*WISAL_LAUNCH_APPROVED/);
  assert.ok(source.indexOf("if (!LOCAL_REQUEST_INTAKE_ENABLED)") < source.indexOf("const contentType"));
  assert.match(source, /استقبال الطلبات المحلية متوقف حتى اكتمال اعتماد الشركاء والتوصيل والدعم والإطلاق/);
});
