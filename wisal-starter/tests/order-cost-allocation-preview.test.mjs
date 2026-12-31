import test from "node:test";
import assert from "node:assert/strict";
import { buildOrderCostAllocationPreview } from "../lib/payments/order-cost-allocation-preview.mjs";

const row = (overrides = {}) => ({
  order_id: "order-1",
  order_item_id: "item-1",
  quantity: 2,
  supplier_supply_price: "10.00",
  shipping_cost: "1.25",
  customs_cost: "0.50",
  other_costs: "0.25",
  wisal_margin: "3.00",
  customer_price: "15.00",
  currency: "SAR",
  ...overrides,
});

test("allocation preview reconciles per-unit components and quantity in minor units", () => {
  const result = buildOrderCostAllocationPreview([row()]);
  assert.equal(result.previewOnly, true);
  assert.equal(result.postingPerformed, false);
  assert.equal(result.summary.matched, 1);
  assert.equal(result.summary.currencies[0].customerMinor, 3000);
  assert.equal(result.summary.currencies[0].supplierSupplyMinor, 2000);
  assert.equal(result.items[0].status, "matched");
});

test("allocation preview flags component mismatch and preserves its signed difference", () => {
  const result = buildOrderCostAllocationPreview([row({ customer_price: "15.01" })]);
  assert.equal(result.summary.mismatched, 1);
  assert.equal(result.items[0].differenceMinorPerUnit, 1);
  assert.equal(result.summary.currencies[0].differenceMinor, 2);
});

test("allocation preview rejects invalid amounts, quantity, and currency without coercing them", () => {
  const result = buildOrderCostAllocationPreview([
    row({ shipping_cost: "-1.00" }),
    row({ quantity: 0 }),
    row({ currency: "UNKNOWN" }),
  ]);
  assert.equal(result.summary.invalid, 3);
  assert.equal(result.summary.currencies.length, 0);
});

test("allocation preview keeps currency totals separate", () => {
  const result = buildOrderCostAllocationPreview([
    row(),
    row({ order_id: "order-2", order_item_id: "item-2", currency: "USD" }),
  ]);
  assert.deepEqual(result.summary.currencies.map((item) => item.currency), ["SAR", "USD"]);
});

test("allocation preview rejects per-row arithmetic overflow", () => {
  const result = buildOrderCostAllocationPreview([
    row({
      supplier_supply_price: "90071992547409.90",
      shipping_cost: "0.00",
      customs_cost: "0.00",
      other_costs: "0.00",
      wisal_margin: "0.00",
      customer_price: "90071992547409.90",
    }),
  ]);
  assert.equal(result.summary.invalid, 1);
  assert.equal(result.summary.currencies.length, 0);
});

test("allocation preview rejects currency bucket overflow without corrupting prior totals", () => {
  const large = row({
    quantity: 1,
    supplier_supply_price: "90071992547409.90",
    shipping_cost: "0.00",
    customs_cost: "0.00",
    other_costs: "0.00",
    wisal_margin: "0.00",
    customer_price: "90071992547409.90",
  });
  const result = buildOrderCostAllocationPreview([
    large,
    { ...large, order_id: "order-2", order_item_id: "item-2" },
  ]);
  assert.equal(result.summary.invalid, 1);
  assert.equal(result.summary.matched, 1);
  assert.equal(result.summary.currencies.length, 1);
  assert.equal(result.summary.currencies[0].items, 1);
});

test("allocation preview accepts exact two-decimal values and rejects excess precision", () => {
  const valid = buildOrderCostAllocationPreview([
    row({
      supplier_supply_price: "10.1",
      shipping_cost: "1.20",
      customs_cost: "0.50",
      other_costs: "0.20",
      wisal_margin: "3.00",
      customer_price: "15.00",
    }),
  ]);
  assert.equal(valid.summary.matched, 1);
  assert.equal(valid.items[0].componentsMinor.supplierSupplyMinor, 1010);

  const invalid = buildOrderCostAllocationPreview([
    row({ supplier_supply_price: "10.001" }),
  ]);
  assert.equal(invalid.summary.invalid, 1);
  assert.equal(invalid.items[0].status, "invalid");
});
