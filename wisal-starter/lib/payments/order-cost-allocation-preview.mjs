const COMPONENTS = [
  ["supplier_supply_price", "supplierSupplyMinor"],
  ["shipping_cost", "shippingMinor"],
  ["customs_cost", "customsMinor"],
  ["other_costs", "otherCostsMinor"],
  ["wisal_margin", "wisalMarginMinor"],
];

function toMinor(value) {
  if (value === null || value === undefined || value === "") return null;
  // Reject non-finite, negative, and over-precision values rather than rounding them.
  const raw = typeof value === "number" ? String(value) : String(value).trim();
  const match = /^(\\d+)(?:\\.(\\d{1,2}))?$/.exec(raw);
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  const minor = whole * 100 + fraction;
  return Number.isSafeInteger(minor) ? minor : null;
}

function safeAdd(left, right) {
  const result = left + right;
  return Number.isSafeInteger(result) ? result : null;
}

function safeMultiply(value, quantity) {
  const result = value * quantity;
  return Number.isSafeInteger(result) ? result : null;
}

function invalidItem(row, quantity, currency) {
  return {
    orderId: row.order_id,
    orderItemId: row.order_item_id,
    quantity: Number.isSafeInteger(quantity) ? quantity : null,
    currency: currency || null,
    status: "invalid",
    differenceMinorPerUnit: null,
    componentsMinor: null,
    totalsMinor: null,
  };
}

/**
 * Read-only estimate from immutable order-time cost snapshots.
 * It deliberately does not create journal entries or supplier payables.
 */
export function buildOrderCostAllocationPreview(rows) {
  const totals = new Map();
  let matched = 0;
  let mismatched = 0;
  let invalid = 0;

  const items = rows.map((row) => {
    const quantity = Number(row.quantity);
    const currency = String(row.currency ?? "").trim().toUpperCase();
    const parsed = COMPONENTS.map(([field]) => toMinor(row[field]));
    const customerUnitMinor = toMinor(row.customer_price);
    const valid = Number.isSafeInteger(quantity) && quantity > 0 &&
      /^[A-Z]{3}$/.test(currency) && parsed.every((value) => value !== null) &&
      customerUnitMinor !== null;
    if (!valid) {
      invalid += 1;
      return invalidItem(row, quantity, currency);
    }

    let componentSum = 0;
    for (const value of parsed) {
      componentSum = safeAdd(componentSum, value);
      if (componentSum === null) break;
    }
    const difference = componentSum === null ? null : customerUnitMinor - componentSum;
    if (componentSum === null || !Number.isSafeInteger(difference)) {
      invalid += 1;
      return invalidItem(row, quantity, currency);
    }

    const componentsMinor = Object.fromEntries(
      COMPONENTS.map(([field, output], index) => [output, parsed[index]])
    );
    const multiplied = Object.fromEntries(
      Object.entries(componentsMinor).map(([key, value]) => [key, safeMultiply(value, quantity)])
    );
    const customerTotal = safeMultiply(customerUnitMinor, quantity);
    const componentTotal = safeMultiply(componentSum, quantity);
    const differenceTotal = safeMultiply(difference, quantity);
    const allSafe = customerTotal !== null && componentTotal !== null &&
      differenceTotal !== null && Object.values(multiplied).every((value) => value !== null);
    if (!allSafe) {
      invalid += 1;
      return invalidItem(row, quantity, currency);
    }

    const prior = totals.get(currency) ?? {
      currency, items: 0, customerMinor: 0, supplierSupplyMinor: 0,
      shippingMinor: 0, customsMinor: 0, otherCostsMinor: 0, wisalMarginMinor: 0,
      componentSumMinor: 0, differenceMinor: 0,
    };
    const next = { ...prior, items: safeAdd(prior.items, 1) };
    next.customerMinor = safeAdd(prior.customerMinor, customerTotal);
    next.componentSumMinor = safeAdd(prior.componentSumMinor, componentTotal);
    next.differenceMinor = safeAdd(prior.differenceMinor, differenceTotal);
    for (const key of Object.keys(multiplied)) {
      next[key] = safeAdd(prior[key], multiplied[key]);
    }
    if (Object.values(next).some((value) => typeof value === "number" && !Number.isSafeInteger(value))) {
      invalid += 1;
      return invalidItem(row, quantity, currency);
    }
    totals.set(currency, next);

    const status = difference === 0 ? "matched" : "mismatch";
    if (status === "matched") matched += 1;
    else mismatched += 1;

    return {
      orderId: row.order_id,
      orderItemId: row.order_item_id,
      quantity,
      currency,
      status,
      differenceMinorPerUnit: difference,
      componentsMinor,
      totalsMinor: { ...multiplied, componentSumMinor: componentTotal, customerMinor: customerTotal },
    };
  });

  return {
    previewOnly: true,
    postingPerformed: false,
    summary: {
      snapshotsReviewed: rows.length,
      matched,
      mismatched,
      invalid,
      currencies: [...totals.values()],
    },
    items,
  };
}
