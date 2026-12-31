const COMPONENTS = [
  ["supplier_supply_price", "supplierSupplyMinor"],
  ["shipping_cost", "shippingMinor"],
  ["customs_cost", "customsMinor"],
  ["other_costs", "otherCostsMinor"],
  ["wisal_margin", "wisalMarginMinor"],
];

function toMinor(value) {
  if (value === null || value === undefined || value === "") return null;
  const raw = typeof value === "number" ? value.toFixed(2) : String(value).trim();
  const match = /^(\\d+)(?:\\.(\\d{1,2}))?$/.exec(raw);
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  const minor = whole * 100 + fraction;
  return Number.isSafeInteger(minor) ? minor : null;
}

function safeMultiply(value, quantity) {
  const result = value * quantity;
  return Number.isSafeInteger(result) ? result : null;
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

    const componentsMinor = Object.fromEntries(COMPONENTS.map(([field, output], index) => [output, parsed[index]]));
    const componentSum = parsed.reduce((sum, value) => sum + value, 0);
    const difference = customerUnitMinor - componentSum;
    const multiplied = Object.fromEntries(Object.entries(componentsMinor).map(([key, value]) => [key, safeMultiply(value, quantity)]));
    const customerTotal = safeMultiply(customerUnitMinor, quantity);
    const allSafe = customerTotal !== null && Object.values(multiplied).every((value) => value !== null);
    if (!allSafe) {
      invalid += 1;
      return {
        orderId: row.order_id,
        orderItemId: row.order_item_id,
        quantity,
        currency,
        status: "invalid",
        differenceMinorPerUnit: null,
        componentsMinor: null,
        totalsMinor: null,
      };
    }

    const status = difference === 0 ? "matched" : "mismatch";
    if (status === "matched") matched += 1;
    else mismatched += 1;

    const bucket = totals.get(currency) ?? {
      currency, items: 0, customerMinor: 0, supplierSupplyMinor: 0,
      shippingMinor: 0, customsMinor: 0, otherCostsMinor: 0, wisalMarginMinor: 0,
      componentSumMinor: 0, differenceMinor: 0,
    };
    bucket.items += 1;
    bucket.customerMinor += customerTotal;
    for (const key of Object.keys(multiplied)) bucket[key] += multiplied[key];
    bucket.componentSumMinor += safeMultiply(componentSum, quantity);
    bucket.differenceMinor += safeMultiply(difference, quantity);
    totals.set(currency, bucket);

    return {
      orderId: row.order_id,
      orderItemId: row.order_item_id,
      quantity,
      currency,
      status,
      differenceMinorPerUnit: difference,
      componentsMinor,
      totalsMinor: { ...multiplied, customerMinor: customerTotal },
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
