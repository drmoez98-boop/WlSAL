import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const script = new URL("./check-payment-env.mjs", import.meta.url).pathname;
function run(env) { return spawnSync(process.execPath, [script], { env: { ...process.env, ...env }, encoding: "utf8" }); }
assert.equal(run({ PAYMENT_MODE: "sandbox", PAYMENT_LIVE_ENABLED: "false", PAYMENT_PROVIDER: "" }).status, 0);
assert.equal(run({ PAYMENT_MODE: "", PAYMENT_LIVE_ENABLED: "", PAYMENT_PROVIDER: "" }).status, 0);
assert.notEqual(run({ PAYMENT_MODE: "live", PAYMENT_LIVE_ENABLED: "false", PAYMENT_PROVIDER: "paymob" }).status, 0);
assert.notEqual(run({ PAYMENT_MODE: "live", PAYMENT_LIVE_ENABLED: "true", PAYMENT_PROVIDER: "" }).status, 0);
assert.notEqual(run({ PAYMENT_MODE: "production", PAYMENT_LIVE_ENABLED: "false", PAYMENT_PROVIDER: "paymob" }).status, 0);
assert.notEqual(run({ PAYMENT_MODE: "live", PAYMENT_LIVE_ENABLED: "true", PAYMENT_PROVIDER: "paymob", VERCEL_ENV: "preview" }).status, 0);
console.log("Payment environment tests: 6/6 passed");
