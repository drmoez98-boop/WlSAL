import test from "node:test";
import assert from "node:assert/strict";
import { formatMinorUnits, parseNonNegativeMoneyToMinorUnits } from "../lib/money-minor-units.mjs";

test("money parser converts exact decimal amounts to integer minor units", () => {
  assert.equal(parseNonNegativeMoneyToMinorUnits("10"), 1000);
  assert.equal(parseNonNegativeMoneyToMinorUnits("10.1"), 1010);
  assert.equal(parseNonNegativeMoneyToMinorUnits("10.01"), 1001);
  assert.equal(parseNonNegativeMoneyToMinorUnits(0.29), 29);
  assert.equal(parseNonNegativeMoneyToMinorUnits("10.000000"), 1000);
});

test("money parser rejects negatives, malformed values, and non-zero precision beyond two decimals", () => {
  for (const value of [-0.01, "-1.00", "1.001", "1.2301", "1e3", "", "NaN", Infinity, null, undefined]) {
    assert.equal(parseNonNegativeMoneyToMinorUnits(value), null, String(value));
  }
});

test("money parser enforces the supported maximum without unsafe integer conversion", () => {
  assert.equal(parseNonNegativeMoneyToMinorUnits("1000000000.00"), 100000000000);
  assert.equal(parseNonNegativeMoneyToMinorUnits("1000000000.01"), null);
});

test("minor-unit formatter produces exact two-decimal database values", () => {
  assert.equal(formatMinorUnits(0), "0.00");
  assert.equal(formatMinorUnits(29), "0.29");
  assert.equal(formatMinorUnits(1500), "15.00");
  assert.throws(() => formatMinorUnits(-1), RangeError);
});

test("admin product pricing uses integer minor units rather than floating-point summation", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../app/api/admin/products/route.ts", import.meta.url), "utf8");
  assert.match(source, /parseNonNegativeMoneyToMinorUnits\(current\?\.supplier_supply_price\)/);
  assert.match(source, /customerPriceMinor = supplierSupplyMinor \+ shippingCostMinor \+ customsCostMinor \+ otherCostsMinor \+ wisalMarginMinor/);
  assert.match(source, /customer_price: formatMinorUnits\(customerPriceMinor\)/);
  assert.doesNotMatch(source, /Math\.round\(\(Number\(current\.supplier_supply_price\)/);
});
