import { getTapSandboxConfig } from "./tap-webhook.mjs";
import { assertMarketplaceSplit } from "./payment-core.mjs";

const API_BASE = "https://api.tap.company/v2";
const SOURCES = new Set(["src_all", "src_card", "src_sa.mada"]);

function requiredText(value, label) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(label + " is required");
  return value.trim();
}

function safeId(value, label) {
  const id = requiredText(value, label);
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) throw new TypeError(label + " has an invalid format");
  return id;
}

function safeIdempotencyKey(value) {
  const key = requiredText(value, "idempotencyKey");
  if (!/^[A-Za-z0-9:_-]{1,128}$/.test(key)) throw new TypeError("idempotencyKey has an invalid format");
  return key;
}

function sarAmount(value) {
  if (typeof value !== "string" && typeof value !== "number") throw new TypeError("SAR amount is required");
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new TypeError("SAR amount must have at most two decimal places");
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount <= 0) throw new RangeError("SAR amount must be positive");
  return Number(amount.toFixed(2));
}

function publicBaseUrl(env) {
  const raw = requiredText(env.WISAL_PUBLIC_URL, "WISAL_PUBLIC_URL");
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new TypeError("WISAL_PUBLIC_URL must be an HTTPS origin without a path, query, or credentials");
  }
  return url.origin;
}

async function tapRequest(path, options = {}) {
  const method = options.method ?? "GET";
  const body = options.body;
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;
  const config = getTapSandboxConfig(env);
  const response = await fetchImpl(API_BASE + path, {
    method,
    headers: {
      authorization: "Bearer " + config.secretKey,
      accept: "application/json",
      "content-type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { throw new Error("Tap returned a non-JSON response"); }
  if (!response.ok) {
    const message = typeof data?.response?.message === "string" ? data.response.message : "Tap request failed";
    const error = new Error(message);
    error.status = response.status;
    error.providerCode = data?.response?.code ?? null;
    throw error;
  }
  if (data.live_mode === true) throw new Error("Tap returned a live-mode response while sandbox mode is required");
  return data;
}

export async function createTapSandboxCharge({
  orderId, amount, customer, idempotencyKey, sourceId = "src_all",
  destinations = undefined, marketplaceRetainedMinor = 0,
  env = process.env, fetchImpl = fetch,
}) {
  const order = safeId(orderId, "orderId");
  const idempotent = safeIdempotencyKey(idempotencyKey);
  if (!SOURCES.has(sourceId)) throw new TypeError("Unsupported Tap payment source");
  if (!customer || typeof customer !== "object" || Array.isArray(customer)) throw new TypeError("Customer details are required");
  const email = requiredText(customer.email, "customer.email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new TypeError("Customer email is invalid");
  const firstName = requiredText(customer.first_name, "customer.first_name");
  const lastName = requiredText(customer.last_name, "customer.last_name");
  const base = publicBaseUrl(env);
  const merchantId = env.TAP_MERCHANT_ID ? requiredText(env.TAP_MERCHANT_ID, "TAP_MERCHANT_ID") : undefined;
  const payload = {
    amount: sarAmount(amount),
    currency: "SAR",
    customer_initiated: true,
    threeDSecure: true,
    save_card: false,
    description: "WISAL order " + order,
    reference: { transaction: order, order, idempotent },
    customer: { first_name: firstName, last_name: lastName, email },
    source: { id: sourceId },
    post: { url: base + "/api/payments/tap/webhook" },
    redirect: { url: base + "/api/payments/tap/redirect" },
    ...(merchantId ? { merchant: { id: merchantId } } : {}),
  };
  const amountMinor = Math.round(payload.amount * 100);
  if (destinations !== undefined) {
    const approvedDestinations = assertMarketplaceSplit({
      capturedAmountMinor: amountMinor,
      destinations,
      marketplaceRetainedMinor,
    });
    payload.destinations = {
      destination: approvedDestinations.map((entry) => ({
        id: entry.destinationId,
        amount: entry.amountMinor / 100,
        currency: "SAR",
      })),
    };
  } else if (marketplaceRetainedMinor !== 0) {
    throw new TypeError("Marketplace retained amount requires approved destinations");
  }
  const result = await tapRequest("/charges/", { method: "POST", body: payload, env, fetchImpl });
  if (typeof result.id !== "string" || !result.id.startsWith("chg_")) throw new Error("Tap response did not contain a valid charge ID");
  if (result.currency !== "SAR" || sarAmount(result.amount) !== payload.amount) throw new Error("Tap charge response amount or currency mismatch");
  const checkoutUrl = result.transaction?.url;
  if (checkoutUrl !== undefined) {
    const parsed = new URL(checkoutUrl);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      throw new Error("Tap returned an unsafe checkout URL");
    }
  }
  return Object.freeze({
    id: result.id,
    status: result.status,
    amount: result.amount,
    currency: result.currency,
    checkoutUrl: checkoutUrl ?? null,
    reference: result.reference ?? null,
    merchantId: typeof result.merchant?.id === "string" ? result.merchant.id : null,
    liveMode: false,
  });
}

export async function retrieveTapSandboxCharge({ chargeId, env = process.env, fetchImpl = fetch }) {
  const id = safeId(chargeId, "chargeId");
  if (!id.startsWith("chg_")) throw new TypeError("Invalid Tap charge ID");
  const result = await tapRequest("/charges/" + encodeURIComponent(id), { env, fetchImpl });
  if (result.id !== id || result.currency !== "SAR") throw new Error("Tap charge response does not match the requested charge");
  return Object.freeze({
    id: result.id,
    status: result.status,
    amount: result.amount,
    currency: result.currency,
    reference: result.reference ?? null,
    liveMode: false,
  });
}

export async function createTapSandboxRefund({
  chargeId, amount, reason, idempotencyKey, env = process.env, fetchImpl = fetch,
}) {
  const id = safeId(chargeId, "chargeId");
  if (!id.startsWith("chg_")) throw new TypeError("Invalid Tap charge ID");
  if (!["duplicate", "fraudulent", "requested_by_customer"].includes(reason)) throw new TypeError("Unsupported Tap refund reason");
  const idempotent = safeIdempotencyKey(idempotencyKey);
  const requestedAmount = sarAmount(amount);
  const base = publicBaseUrl(env);
  const result = await tapRequest("/refunds/", {
    method: "POST",
    env,
    fetchImpl,
    body: {
      charge_id: id,
      amount: requestedAmount,
      currency: "SAR",
      reason,
      reference: { idempotent },
      post: { url: base + "/api/payments/tap/refund-webhook" },
    },
  });
  if (typeof result.id !== "string" || !result.id.startsWith("re_") || result.charge_id !== id || result.currency !== "SAR" || sarAmount(result.amount) !== requestedAmount) {
    throw new Error("Tap refund response does not match the requested charge or amount");
  }
  return Object.freeze({
    id: result.id,
    chargeId: result.charge_id,
    status: result.status,
    amount: result.amount,
    currency: result.currency,
    reference: result.reference ?? null,
    merchantId: typeof result.merchant?.id === "string" ? result.merchant.id : null,
    liveMode: false,
  });
}


export async function retrieveTapSandboxRefund({ refundId, env = process.env, fetchImpl = fetch }) {
  const id = safeId(refundId, "refundId");
  if (!id.startsWith("re_")) throw new TypeError("Invalid Tap refund ID");
  const result = await tapRequest("/refunds/" + encodeURIComponent(id), { env, fetchImpl });
  if (result.id !== id || result.object !== "refund" || result.currency !== "SAR" ||
      typeof result.charge_id !== "string" || !result.charge_id.startsWith("chg_")) {
    throw new Error("Tap refund response does not match the requested refund");
  }
  return Object.freeze({
    id: result.id,
    chargeId: result.charge_id,
    status: result.status,
    amount: result.amount,
    currency: result.currency,
    reference: result.reference ?? null,
    merchantId: typeof result.merchant?.id === "string" ? result.merchant.id : null,
    liveMode: false,
  });
}
