export type DeliveryStatus =
  | "not_requested"
  | "quoted"
  | "dispatch_pending"
  | "accepted"
  | "courier_assigned"
  | "picked_up"
  | "in_transit"
  | "delivered"
  | "rejected"
  | "cancelled"
  | "failed"
  | "needs_manual_review";

export type DeliveryQuote = {
  provider: string;
  providerQuoteId: string;
  amountMinor: number;
  currency: string;
  estimatedMinutes: number | null;
  expiresAt: string | null;
};

export type CreateDeliveryRequest = {
  orderId: string;
  quoteId: string;
  pickup: { name: string; phone: string; address: string };
  dropoff: { name: string; phone: string; address: string };
  idempotencyKey: string;
};

export type ProviderDelivery = {
  provider: string;
  providerDeliveryId: string;
  providerStatus: string;
  status: DeliveryStatus;
  occurredAt: string;
  trackingUrl: string | null;
  courierName: string | null;
  courierPhone: string | null;
  rawEvent: unknown;
};

export interface DeliveryProviderAdapter {
  readonly name: string;
  quote(input: {
    orderId: string;
    pickupAddress: string;
    dropoffAddress: string;
    serviceType: string;
  }): Promise<DeliveryQuote>;
  createDelivery(input: CreateDeliveryRequest): Promise<ProviderDelivery>;
  cancelDelivery(providerDeliveryId: string, reason: string): Promise<void>;
  getDelivery(providerDeliveryId: string): Promise<ProviderDelivery>;
  verifyWebhook(payload: unknown, signature: string | null): Promise<ProviderDelivery>;
}

export type DeliveryProviderCandidate = {
  provider: string;
  eligible: boolean;
  serviceAreaMatch: boolean;
  estimatedMinutes: number | null;
  quotedAmountMinor: number | null;
  currency: string | null;
  reliabilityScore: number | null;
};

/** Deterministic shortlist ordering; this does not dispatch or choose a provider automatically. */
export function rankDeliveryCandidates(
  candidates: DeliveryProviderCandidate[],
): DeliveryProviderCandidate[] {
  return candidates
    .filter((candidate) => candidate.eligible && candidate.serviceAreaMatch)
    .slice()
    .sort((a, b) => {
      const aTime = a.estimatedMinutes ?? Number.MAX_SAFE_INTEGER;
      const bTime = b.estimatedMinutes ?? Number.MAX_SAFE_INTEGER;
      if (aTime !== bTime) return aTime - bTime;
      // Minor-unit amounts are comparable only when both quotes use the same currency.
      if (a.currency && a.currency === b.currency) {
        const aCost = a.quotedAmountMinor ?? Number.MAX_SAFE_INTEGER;
        const bCost = b.quotedAmountMinor ?? Number.MAX_SAFE_INTEGER;
        if (aCost !== bCost) return aCost - bCost;
      }
      const reliability = (b.reliabilityScore ?? -1) - (a.reliabilityScore ?? -1);
      if (reliability !== 0) return reliability;
      return a.provider.localeCompare(b.provider);
    });
}
