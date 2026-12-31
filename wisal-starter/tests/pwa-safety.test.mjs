import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const layoutUrl = new URL("../app/layout.tsx", import.meta.url);
const manifestUrl = new URL("../app/manifest.ts", import.meta.url);
const workerUrl = new URL("../public/sw.js", import.meta.url);
const registerUrl = new URL("../app/PwaRegister.tsx", import.meta.url);

test("WISAL PWA metadata uses the official identity and installable manifest", async () => {
  const layout = await readFile(layoutUrl, "utf8");
  const manifest = await readFile(manifestUrl, "utf8");
  assert.match(layout, /manifest: "\/manifest\.webmanifest"/);
  assert.match(layout, /appleWebApp: \{ capable: true/);
  assert.match(layout, /wisal-icon-180\.png/);
  assert.match(manifest, /name: "وِصال \| WISAL"/);
  assert.match(manifest, /display: "standalone"/);
  assert.match(manifest, /dir: "rtl"/);
  assert.match(manifest, /wisal-icon-512\.png/);
  assert.match(manifest, /purpose: "maskable"/);
});

test("offline service worker caches only public static assets and the public homepage", async () => {
  const worker = await readFile(workerUrl, "utf8");
  assert.match(worker, /request\.method !== "GET"/);
  assert.match(worker, /url\.origin !== self\.location\.origin/);
  assert.match(worker, /url\.pathname\.startsWith\("\/_next\/static\/"\)/);
  assert.match(worker, /url\.pathname\.startsWith\("\/brand\/"\)/);
  assert.match(worker, /request\.mode !== "navigate" \|\| url\.pathname !== "\/"/);
  assert.match(worker, /cache\.put\("\/", response\.clone\(\)\)/);
  assert.match(worker, /\.catch\(\(\) => undefined\)\s*\.then\(\(\) => response\)/);
  assert.doesNotMatch(worker, /url\.pathname\.startsWith\("\/api\/"\)/);
  assert.doesNotMatch(worker, /url\.pathname\.startsWith\("\/auth\/"\)/);
});

test("service worker registration handles browsers without support and page load timing", async () => {
  const register = await readFile(registerUrl, "utf8");
  assert.match(register, /"serviceWorker" in navigator/);
  assert.match(register, /document\.readyState === "complete"/);
  assert.match(register, /navigator\.serviceWorker\.register\("\/sw\.js"/);
});
