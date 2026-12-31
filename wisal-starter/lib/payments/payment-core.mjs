const ALLOWED_CURRENCIES = new Set(["SAR"]);
const STATES = new Set(["pending", "initiated", "captured", "failed", "expired", "partially_refunded", "refunded", "disputed"]);
const TRANSITIONS = {
  pending: new Set(["initiated", "captured", "failed", "expired"]),
  initiated: new Set(["captured", "failed", "expired"]),
  captured: new Set(["partially_refunded", "refunded", "disputed"]),
  partially_refunded: new Set(["refunded", "disputed"]),
  failed: new Set(),
  expired: new Set(),
  refunded: new Set(),
  disputed: new Set(["captured", "partially_refunded", "refunded"]),
};

function decimalToMinorUnits(value) {
  if (!(typeof value === "string" || typeof value === "number")) throw new TypeError("Amount must be a decimal string or number");
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new TypeError("Amount must have at most two decimal places");
  const [whole, fraction = ""] = raw.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(minor) || minor <= 0) throw new RangeError("Amount must be a positive safe SAR amount");
  return minor;
}

export function createPaymentSnapshot({ orderId, customerId, amount, currency = "SAR", lineItems, deliveryAmount = "0.00", taxAmount = "0.00" }) {
  if (typeof orderId !== "string" || !orderId.trim()) throw new TypeError("A trusted order ID is required");
  if (typeof customerId !== "string" || !customerId.trim()) throw new TypeError("An authenticated customer ID is required");
  if (!ALLOWED_CURRENCIES.has(currency)) throw new TypeError("Only SAR payments are supported");
  if (!Array.isArray(lineItems) || lineItems.length === 0) throw new TypeError("A non-empty server-calculated line item list is required");
  const items = lineItems.map((item) => {
    if (!item || typeof item.productId !== "string" || !item.productId || !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new TypeError("Invalid order line item");
    }
    return Object.freeze({ productId: item.productId, quantity: item.quantity, unitAmountMinor: decimalToMinorUnits(item.unitAmount) });
  });
  const itemsTotal = items.reduce((sum, item) => sum + item.quantity * item.unitAmountMinor, 0);
  if (!Number.isSafeInteger(itemsTotal)) throw new RangeError("Order item total exceeds safe integer range");
  const nonNegativeMinorUnits = (value) => value === 0 || value === "0" || value === "0.0" || value === "0.00" ? 0 : decimalToMinorUnits(value);
  const deliveryMinor = nonNegativeMinorUnits(deliveryAmount);
  const taxMinor = nonNegativeMinorUnits(taxAmount);
  const totalMinor = decimalToMinorUnits(amount);
  if (!Number.isSafeInteger(itemsTotal + deliveryMinor + taxMinor)) throw new RangeError("Order total exceeds safe integer range");
  if (itemsTotal + deliveryMinor + taxMinor !== totalMinor) throw new RangeError("Payment amount does not match server-calculated items, delivery, and tax");
  return Object.freeze({
    orderId, customerId, currency,
    amountMinor: totalMinor,
    items: Object.freeze(items),
    deliveryAmountMinor: deliveryMinor,
    taxAmountMinor: taxMinor,
  });
}

export function assertPaymentTransition(current, next) {
  if (!STATES.has(current) || !STATES.has(next)) throw new TypeError("Unknown payment state");
  if (!TRANSITIONS[current].has(next)) throw new Error(`Invalid payment transition: ${current} -> ${next}`);
  return true;
}

export function assertMarketplaceSplit({ capturedAmountMinor, destinations, marketplaceRetainedMinor = 0 }) {
  if (!Number.isSafeInteger(capturedAmountMinor) || capturedAmountMinor <= 0) throw new TypeError("Captured amount must be positive minor units");
  if (!Number.isSafeInteger(marketplaceRetainedMinor) || marketplaceRetainedMinor < 0) throw new TypeError("Marketplace retained amount must be non-negative minor units");
  if (!Array.isArray(destinations) || destinations.length === 0) throw new TypeError("At least one approved destination is required");
  const seen = new Set();
  const normalized = destinations.map((entry) => {
    if (!entry || typeof entry.destinationId !== "string" || !entry.destinationId.trim() ||
        !Number.isSafeInteger(entry.amountMinor) || entry.amountMinor <= 0) throw new TypeError("Invalid marketplace destination");
    if (seen.has(entry.destinationId)) throw new Error("Duplicate marketplace destination");
    seen.add(entry.destinationId);
    return Object.freeze({ destinationId: entry.destinationId, amountMinor: entry.amountMinor });
  });
  const sum = normalized.reduce((total, item) => total + item.amountMinor, 0);
  if (sum + marketplaceRetainedMinor !== capturedAmountMinor) {
    throw new RangeError("Destination amounts plus the marketplace retained balance must exactly equal the captured amount");
  }
  return Object.freeze(normalized);
}

export function calculateRefund({ capturedAmountMinor, alreadyRefundedMinor = 0, requestedRefundMinor }) {
  for (const value of [capturedAmountMinor, alreadyRefundedMinor, requestedRefundMinor]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new TypeError("Refund values must be non-negative integer minor units");
  }
  if (capturedAmountMinor <= 0 || requestedRefundMinor <= 0 || alreadyRefundedMinor + requestedRefundMinor > capturedAmountMinor) {
    throw new RangeError("Refund exceeds the remaining captured amount");
  }
  const totalRefundedMinor = alreadyRefundedMinor + requestedRefundMinor;
  return Object.freeze({
    refundedAmountMinor: requestedRefundMinor,
    totalRefundedMinor,
    remainingCapturedMinor: capturedAmountMinor - totalRefundedMinor,
    nextStatus: totalRefundedMinor === capturedAmountMinor ? "refunded" : "partially_refunded",
  });
}

export function buildPaymentIdempotencyKey({ orderId, attempt }) {
  if (typeof orderId !== "string" || !orderId.trim() || !Number.isSafeInteger(attempt) || attempt < 1) {
    throw new TypeError("Order ID and positive payment attempt are required");
  }
  return `wisal:${orderId}:payment:${attempt}`;
}
