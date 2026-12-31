import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Tap's documented Charge webhook hashstring verification.
 * The secret is the Tap API secret key and must only be read on the server.
 * Reference: https://developers.tap.company/docs/webhook
 */
export function buildTapChargeHashstring(charge, secretKey) {
  if (!charge || typeof charge !== "object" || Array.isArray(charge)) {
    throw new TypeError("Invalid Tap charge payload");
  }
  if (typeof secretKey !== "string" || !secretKey.trim()) {
    throw new TypeError("Tap secret key is required");
  }

  const id = typeof charge.id === "string" ? charge.id : "";
  const currency = typeof charge.currency === "string" ? charge.currency : "";
  const status = typeof charge.status === "string" ? charge.status : "";
  const gatewayReference = typeof charge.reference?.gateway === "string"
    ? charge.reference.gateway : "";
  const paymentReference = typeof charge.reference?.payment === "string"
    ? charge.reference.payment : "";
  const createdValue = charge.transaction?.created ?? charge.created;
  const created = createdValue === undefined || createdValue === null
    ? "" : String(createdValue);
  const amountValue = typeof charge.amount === "number" || typeof charge.amount === "string"
    ? Number(charge.amount) : Number.NaN;

  if (!id || currency !== "SAR" || !status || !Number.isFinite(amountValue) || amountValue < 0 || !created) {
    throw new TypeError("Tap charge is missing required hashstring fields");
  }

  // Tap specifies standard currency precision; SAR uses two decimal places.
  const amount = amountValue.toFixed(2);
  const data = "x_id" + id +
    "x_amount" + amount +
    "x_currency" + currency +
    "x_gateway_reference" + gatewayReference +
    "x_payment_reference" + paymentReference +
    "x_status" + status +
    "x_created" + created;

  return createHmac("sha256", secretKey).update(data, "utf8").digest("hex");
}

export function verifyTapChargeWebhook(charge, receivedHashstring, secretKey) {
  if (typeof receivedHashstring !== "string" || !/^[a-f0-9]{64}$/i.test(receivedHashstring)) {
    return false;
  }
  let expected;
  try {
    expected = buildTapChargeHashstring(charge, secretKey);
  } catch {
    return false;
  }
  const expectedBytes = Buffer.from(expected, "hex");
  const receivedBytes = Buffer.from(receivedHashstring, "hex");
  return expectedBytes.length === receivedBytes.length &&
    timingSafeEqual(expectedBytes, receivedBytes);
}

/** Fail-closed sandbox configuration. This intentionally cannot enable live mode. */
export function getTapSandboxConfig(env = process.env) {
  if (env.TAP_ENV !== "sandbox") {
    throw new Error("Tap integration is disabled: TAP_ENV must explicitly be sandbox");
  }
  const secretKey = env.TAP_MERCHANT_SECRET_KEY;
  if (typeof secretKey !== "string" || !secretKey.startsWith("sk_test_")) {
    throw new Error("A valid Tap sandbox secret key is required");
  }
  return Object.freeze({
    apiBaseUrl: "https://api.tap.company",
    secretKey,
    environment: "sandbox",
  });
}
