import assert from "node:assert/strict";
import {
  assertDeliveryTransition,
  canTransitionDelivery,
  normalizeProviderStatus,
} from "../lib/delivery/status.ts";
import { rankDeliveryCandidates } from "../lib/delivery/types.ts";

assert.equal(normalizeProviderStatus("driver-assigned"), "courier_assigned");
assert.equal(normalizeProviderStatus("Completed"), "delivered");
assert.equal(normalizeProviderStatus("unexpected_vendor_state"), "needs_manual_review");
assert.equal(canTransitionDelivery("dispatch_pending", "accepted"), true);
assert.equal(canTransitionDelivery("delivered", "dispatch_pending"), false);
assert.equal(canTransitionDelivery("in_transit", "picked_up"), false);
assert.doesNotThrow(() => assertDeliveryTransition("accepted", "courier_assigned"));
assert.throws(() => assertDeliveryTransition("delivered", "dispatch_pending"));

const candidates = [
  { provider: "outside", eligible: true, serviceAreaMatch: false, estimatedMinutes: 1, quotedAmountMinor: 1, currency: "SAR", reliabilityScore: 99 },
  { provider: "slow", eligible: true, serviceAreaMatch: true, estimatedMinutes: 40, quotedAmountMinor: 1000, currency: "SAR", reliabilityScore: 99 },
  { provider: "fast-expensive", eligible: true, serviceAreaMatch: true, estimatedMinutes: 20, quotedAmountMinor: 1500, currency: "SAR", reliabilityScore: 90 },
  { provider: "fast-cheap", eligible: true, serviceAreaMatch: true, estimatedMinutes: 20, quotedAmountMinor: 900, currency: "SAR", reliabilityScore: 80 },
  { provider: "disabled", eligible: false, serviceAreaMatch: true, estimatedMinutes: 2, quotedAmountMinor: 1, currency: "SAR", reliabilityScore: 100 },
];
assert.deepEqual(rankDeliveryCandidates(candidates).map((x) => x.provider), [
  "fast-cheap", "fast-expensive", "slow",
]);

// Do not compare minor-unit prices across different currencies.
const crossCurrency = [
  { provider: "sar-provider", eligible: true, serviceAreaMatch: true, estimatedMinutes: 15, quotedAmountMinor: 900, currency: "SAR", reliabilityScore: 70 },
  { provider: "usd-provider", eligible: true, serviceAreaMatch: true, estimatedMinutes: 15, quotedAmountMinor: 100, currency: "USD", reliabilityScore: 95 },
];
assert.deepEqual(rankDeliveryCandidates(crossCurrency).map((x) => x.provider), [
  "usd-provider", "sar-provider",
]);
console.log("WISAL delivery core tests passed");
