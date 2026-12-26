import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { verifyPaymobTransactionHmac } from "../lib/payments/paymob-hmac.ts";

const obj = {
  amount_cents: 50000, created_at: "2026-12-26T08:00:00Z", currency: "EGP",
  error_occured: false, has_parent_transaction: false, id: 987654, integration_id: 12345,
  is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false,
  is_standalone_payment: true, is_voided: false, order: { id: 456789 }, owner: 112233,
  pending: false, source_data: { pan: "2346", sub_type: "MasterCard", type: "card" }, success: true,
};
const secret = "test-only-hmac-secret";
const values = [
  obj.amount_cents, obj.created_at, obj.currency, obj.error_occured, obj.has_parent_transaction,
  obj.id, obj.integration_id, obj.is_3d_secure, obj.is_auth, obj.is_capture, obj.is_refunded,
  obj.is_standalone_payment, obj.is_voided, obj.order.id, obj.owner, obj.pending,
  obj.source_data.pan, obj.source_data.sub_type, obj.source_data.type, obj.success,
];
const signed = values.map(v => typeof v === "boolean" ? (v ? "true" : "false") : String(v)).join("");
const signature = createHmac("sha512", secret).update(signed).digest("hex");
const payload = { type: "TRANSACTION", obj };

assert.equal(verifyPaymobTransactionHmac(payload, signature, secret), true);
assert.equal(verifyPaymobTransactionHmac({ type: "TRANSACTION", obj: { ...obj, amount_cents: 50001 } }, signature, secret), false);
assert.equal(verifyPaymobTransactionHmac(payload, "bad-signature", secret), false);
assert.equal(verifyPaymobTransactionHmac({ type: "TRANSACTION" }, signature, secret), false);
console.log("Production Paymob HMAC verifier tests: 4/4 passed");
