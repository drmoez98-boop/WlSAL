import { createHmac, timingSafeEqual } from "node:crypto";
import assert from "node:assert/strict";

const obj = {
  amount_cents: 50000, created_at: "2026-12-26T08:00:00Z", currency: "EGP",
  error_occured: false, has_parent_transaction: false, id: 987654,
  integration_id: 12345, is_3d_secure: true, is_auth: false, is_capture: false,
  is_refunded: false, is_standalone_payment: true, is_voided: false,
  order: { id: 456789 }, owner: 112233, pending: false,
  source_data: { pan: "2346", sub_type: "MasterCard", type: "card" }, success: true,
};
const secret = "test-only-hmac-secret";
const fields = [
  obj.amount_cents, obj.created_at, obj.currency, obj.error_occured,
  obj.has_parent_transaction, obj.id, obj.integration_id, obj.is_3d_secure,
  obj.is_auth, obj.is_capture, obj.is_refunded, obj.is_standalone_payment,
  obj.is_voided, obj.order.id, obj.owner, obj.pending,
  obj.source_data.pan, obj.source_data.sub_type, obj.source_data.type, obj.success,
];
const signature = createHmac("sha512", secret).update(fields.map(v => typeof v === "boolean" ? String(v) : String(v)).join("")).digest("hex");
function verify(payload, received) {
  if (!payload?.obj || !received || !secret) return false;
  const o = payload.obj;
  const signed = [o.amount_cents,o.created_at,o.currency,o.error_occured,o.has_parent_transaction,
    o.id,o.integration_id,o.is_3d_secure,o.is_auth,o.is_capture,o.is_refunded,
    o.is_standalone_payment,o.is_voided,o.order?.id,o.owner,o.pending,
    o.source_data?.pan,o.source_data?.sub_type,o.source_data?.type,o.success]
    .map(v => typeof v === "boolean" ? (v ? "true" : "false") : String(v)).join("");
  const expected = createHmac("sha512", secret).update(signed).digest();
  const actual = Buffer.from(received, "hex");
  return actual.length === expected.length && timingSafeEqual(expected, actual);
}
assert.equal(verify({ type: "TRANSACTION", obj }, signature), true, "valid callback must pass");
assert.equal(verify({ type: "TRANSACTION", obj: { ...obj, amount_cents: 50001 } }, signature), false, "tampered amount must fail");
assert.equal(verify({ type: "TRANSACTION", obj }, "bad-signature"), false, "invalid signature must fail");
assert.equal(verify({ type: "TRANSACTION" }, signature), false, "missing payload must fail");
console.log("Paymob HMAC tests: 4/4 passed");
