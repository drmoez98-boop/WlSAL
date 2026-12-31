import test from "node:test";
import assert from "node:assert/strict";
import {
  createTapSandboxCharge,
  retrieveTapSandboxCharge,
  createTapSandboxRefund,
  retrieveTapSandboxRefund,
} from "../lib/payments/tap-client.mjs";

const env = {
  TAP_ENV: "sandbox",
  TAP_MERCHANT_SECRET_KEY: "sk_test_wisal_fake_for_unit_tests",
  WISAL_PUBLIC_URL: "https://wisal.example",
  TAP_MERCHANT_ID: "merchant_test",
};
const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => JSON.stringify(body),
});

test("creates only a SAR sandbox charge with server-owned callback URLs and idempotency", async () => {
  let request;
  const result = await createTapSandboxCharge({
    orderId: "order_123",
    amount: "25.50",
    idempotencyKey: "wisal:order_123:payment:1",
    customer: { first_name: "Test", last_name: "Customer", email: "test@example.com" },
    env,
    fetchImpl: async (url, options) => {
      request = { url, options, body: JSON.parse(options.body) };
      return response({ id: "chg_test123", status: "INITIATED", amount: 25.5, currency: "SAR", transaction: { url: "https://checkout.tap.company/session" }, live_mode: false });
    },
  });
  assert.equal(request.url, "https://api.tap.company/v2/charges/");
  assert.equal(request.options.headers.authorization, `Bearer ${env.TAP_MERCHANT_SECRET_KEY}`);
  assert.equal(request.body.amount, 25.5);
  assert.equal(request.body.currency, "SAR");
  assert.equal(request.body.reference.idempotent, "wisal:order_123:payment:1");
  assert.equal(request.body.post.url, "https://wisal.example/api/payments/tap/webhook");
  assert.equal(request.body.redirect.url, "https://wisal.example/api/payments/tap/redirect");
  assert.equal(request.body.save_card, false);
  assert.equal(result.checkoutUrl, "https://checkout.tap.company/session");
  assert.equal(result.liveMode, false);
});

test("sends only validated marketplace destinations and retains the exact remainder", async () => {
  let sent;
  await createTapSandboxCharge({
    orderId: "order_split", amount: "100.00", idempotencyKey: "split_attempt_1",
    customer: { first_name: "A", last_name: "B", email: "a@example.com" },
    destinations: [{ destinationId: "tap_dest_test_1", amountMinor: 7000 }],
    marketplaceRetainedMinor: 3000,
    env,
    fetchImpl: async (_url, options) => {
      sent = JSON.parse(options.body);
      return response({ id: "chg_split123", status: "INITIATED", amount: 100, currency: "SAR", transaction: { url: "https://checkout.tap.company/session" } });
    },
  });
  assert.deepEqual(sent.destinations.destination, [{ id: "tap_dest_test_1", amount: 70, currency: "SAR" }]);
  await assert.rejects(createTapSandboxCharge({
    orderId: "order_split", amount: "100.00", idempotencyKey: "split_attempt_2",
    customer: { first_name: "A", last_name: "B", email: "a@example.com" },
    destinations: [{ destinationId: "tap_dest_test_1", amountMinor: 7000 }],
    marketplaceRetainedMinor: 2000,
    env,
    fetchImpl: async () => { throw new Error("network must not be called for invalid split"); },
  }), /must exactly equal/);
});

test("rejects live mode, unsafe callback origins, and unsupported sources before network", async () => {
  let called = false;
  const fetchImpl = async () => { called = true; throw new Error("must not call network"); };
  await assert.rejects(createTapSandboxCharge({
    orderId: "order_1", amount: "1.00", idempotencyKey: "idem_1",
    customer: { first_name: "A", last_name: "B", email: "a@example.com" },
    env: { ...env, TAP_ENV: "live" }, fetchImpl,
  }), /TAP_ENV/);
  await assert.rejects(createTapSandboxCharge({
    orderId: "order_1", amount: "1.00", idempotencyKey: "idem_1",
    customer: { first_name: "A", last_name: "B", email: "a@example.com" },
    env: { ...env, WISAL_PUBLIC_URL: "http://wisal.example" }, fetchImpl,
  }), /HTTPS origin/);
  await assert.rejects(createTapSandboxCharge({
    orderId: "order_1", amount: "1.00", idempotencyKey: "idem_1",
    customer: { first_name: "A", last_name: "B", email: "a@example.com" },
    sourceId: "src_all;evil", env, fetchImpl,
  }), /Unsupported Tap payment source/);
  assert.equal(called, false);
});

test("rejects amount and checkout URL mismatches", async () => {
  const input = {
    orderId: "order_1", amount: "12.00", idempotencyKey: "idem_1",
    customer: { first_name: "A", last_name: "B", email: "a@example.com" }, env,
  };
  await assert.rejects(createTapSandboxCharge({
    ...input, fetchImpl: async () => response({ id: "chg_test", status: "INITIATED", amount: 12.01, currency: "SAR" }),
  }), /amount or currency mismatch/);
  await assert.rejects(createTapSandboxCharge({
    ...input, fetchImpl: async () => response({ id: "chg_test", status: "INITIATED", amount: 12, currency: "SAR", transaction: { url: "http://evil.example/pay" } }),
  }), /unsafe checkout URL/);
});

test("retrieves only valid charge IDs and validates refund responses", async () => {
  let url;
  const charge = await retrieveTapSandboxCharge({
    chargeId: "chg_test123", env,
    fetchImpl: async (requestUrl) => { url = requestUrl; return response({ id: "chg_test123", status: "CAPTURED", amount: 4, currency: "SAR" }); },
  });
  assert.equal(url, "https://api.tap.company/v2/charges/chg_test123");
  assert.equal(charge.status, "CAPTURED");
  await assert.rejects(retrieveTapSandboxCharge({ chargeId: "evil", env, fetchImpl: async () => response({}) }), /Invalid Tap charge ID/);
  const refund = await createTapSandboxRefund({
    chargeId: "chg_test123", amount: "4.00", reason: "requested_by_customer",
    idempotencyKey: "refund_1", env,
    fetchImpl: async (_url, options) => {
      const body = JSON.parse(options.body);
      assert.equal(body.reference.idempotent, "refund_1");
      return response({ id: "re_test", charge_id: "chg_test123", status: "PENDING", amount: 4, currency: "SAR" });
    },
  });
  assert.equal(refund.chargeId, "chg_test123");
  await assert.rejects(createTapSandboxRefund({
    chargeId: "chg_test123", amount: "5.00", reason: "bad_reason",
    idempotencyKey: "refund_2", env, fetchImpl: async () => response({}),
  }), /Unsupported Tap refund reason/);
});

test("surfaces provider errors without exposing secret values", async () => {
  await assert.rejects(createTapSandboxCharge({
    orderId: "order_1", amount: "2.00", idempotencyKey: "idem_2",
    customer: { first_name: "A", last_name: "B", email: "a@example.com" }, env,
    fetchImpl: async () => response({ response: { message: "declined", code: "DECLINED" } }, 422),
  }), (error) => error.status === 422 && error.message === "declined" && !error.message.includes(env.TAP_MERCHANT_SECRET_KEY));
});


test("creates and retrieves only verified SAR sandbox refunds", async () => {
  let createBody;
  const created = await createTapSandboxRefund({
    chargeId: "chg_test123", amount: "2.50", reason: "requested_by_customer",
    idempotencyKey: "wisal:refund:attempt1", env,
    fetchImpl: async (url, options) => {
      assert.equal(url, "https://api.tap.company/v2/refunds/");
      createBody = JSON.parse(options.body);
      return response({
        id: "re_test123", object: "refund", charge_id: "chg_test123",
        status: "ACCEPTED", amount: 2.5, currency: "SAR", live_mode: false,
        merchant: { id: "merchant_test" },
        reference: { idempotent: "wisal:refund:attempt1" },
      });
    },
  });
  assert.equal(createBody.post.url, "https://wisal.example/api/payments/tap/refund-webhook");
  assert.equal(created.id, "re_test123");
  assert.equal(created.liveMode, false);
  assert.equal(created.merchantId, "merchant_test");
  assert.equal(created.reference.idempotent, "wisal:refund:attempt1");

  const retrieved = await retrieveTapSandboxRefund({
    refundId: "re_test123", env,
    fetchImpl: async (url) => {
      assert.equal(url, "https://api.tap.company/v2/refunds/re_test123");
      return response({
        id: "re_test123", object: "refund", charge_id: "chg_test123",
        status: "REFUNDED", amount: 2.5, currency: "SAR", live_mode: false,
        merchant: { id: "merchant_test" },
        reference: { idempotent: "wisal:refund:attempt1" },
      });
    },
  });
  assert.equal(retrieved.status, "REFUNDED");
  assert.equal(retrieved.chargeId, "chg_test123");
  assert.equal(retrieved.merchantId, "merchant_test");
  await assert.rejects(retrieveTapSandboxRefund({
    refundId: "re_wrong", env,
    fetchImpl: async () => response({ id: "re_other", object: "refund", charge_id: "chg_test123", amount: 2.5, currency: "SAR" }),
  }), /does not match/);
});
