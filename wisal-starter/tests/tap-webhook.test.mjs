import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  buildTapChargeHashstring,
  verifyTapChargeWebhook,
  getTapSandboxConfig,
} from "../lib/payments/tap-webhook.mjs";

const secret = "sk_test_wisal_unit_test_secret";
const charge = {
  id: "chg_test_123",
  amount: 12.5,
  currency: "SAR",
  status: "CAPTURED",
  transaction: { created: "1760000000000" },
  reference: { gateway: "gw_123", payment: "pay_123" },
};

function independentExpectedHash(payload, key) {
  const amount = Number(payload.amount).toFixed(2);
  const data = "x_id" + payload.id +
    "x_amount" + amount +
    "x_currency" + payload.currency +
    "x_gateway_reference" + payload.reference.gateway +
    "x_payment_reference" + payload.reference.payment +
    "x_status" + payload.status +
    "x_created" + payload.transaction.created;
  return createHmac("sha256", key).update(data, "utf8").digest("hex");
}

test("Tap Charge hashstring matches documented HMAC-SHA256 field order", () => {
  const expected = independentExpectedHash(charge, secret);
  assert.equal(buildTapChargeHashstring(charge, secret), expected);
  assert.equal(verifyTapChargeWebhook(charge, expected, secret), true);
});

test("Tap webhook rejects modified payload, wrong secret, and malformed header", () => {
  const hash = buildTapChargeHashstring(charge, secret);
  assert.equal(verifyTapChargeWebhook({ ...charge, amount: 13 }, hash, secret), false);
  assert.equal(verifyTapChargeWebhook(charge, hash, "sk_test_wrong"), false);
  assert.equal(verifyTapChargeWebhook(charge, "not-a-hash", secret), false);
});

test("Tap hashstring rejects missing or invalid SAR charge fields", () => {
  assert.throws(() => buildTapChargeHashstring({ ...charge, currency: "USD" }, secret));
  assert.throws(() => buildTapChargeHashstring({ ...charge, amount: "NaN" }, secret));
  assert.throws(() => buildTapChargeHashstring({ ...charge, id: "" }, secret));
});

test("Tap sandbox config fails closed unless explicit sandbox and test key are present", () => {
  assert.throws(() => getTapSandboxConfig({ TAP_ENV: "live", TAP_MERCHANT_SECRET_KEY: "sk_live_no" }));
  assert.throws(() => getTapSandboxConfig({ TAP_ENV: "sandbox", TAP_MERCHANT_SECRET_KEY: "sk_live_no" }));
  assert.throws(() => getTapSandboxConfig({ TAP_ENV: "sandbox" }));
  assert.deepEqual(
    getTapSandboxConfig({ TAP_ENV: "sandbox", TAP_MERCHANT_SECRET_KEY: secret }),
    { apiBaseUrl: "https://api.tap.company", secretKey: secret, environment: "sandbox" },
  );
});

test("Tap sandbox configuration never accepts a live key", () => {
  assert.throws(() => getTapSandboxConfig({ TAP_ENV: "live", TAP_MERCHANT_SECRET_KEY: "sk_live_real" }));
});


test("Tap refund webhook hashstring accepts the refund created timestamp", () => {
  const refund = {
    id: "re_test_123",
    amount: 7.25,
    currency: "SAR",
    status: "REFUNDED",
    created: "1760000000123",
    reference: { gateway: "gw_refund", payment: "pay_refund", idempotent: "wisal:refund:123" },
  };
  const hash = buildTapChargeHashstring(refund, secret);
  assert.equal(verifyTapChargeWebhook(refund, hash, secret), true);
  assert.equal(verifyTapChargeWebhook({ ...refund, amount: 7.26 }, hash, secret), false);
});
