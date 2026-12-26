export type CheckoutRequest = {
  orderId: string; amountMinor: number; currency: string; customerEmail?: string;
  returnUrl: string; idempotencyKey: string;
};
export type CheckoutSession = { provider: string; providerSessionId: string; redirectUrl: string; expiresAt?: string };
export type VerifiedPaymentEvent = {
  provider: string; providerEventId: string; providerTransactionId: string;
  orderId: string; amountMinor: number; currency: string; outcome: "paid" | "failed" | "cancelled";
};

/** Provider implementations must authenticate raw webhook bodies before returning an event. */
export interface PaymentProvider {
  readonly name: string;
  createCheckoutSession(input: CheckoutRequest): Promise<CheckoutSession>;
  verifyWebhook(rawBody: string, signature: string | null): Promise<VerifiedPaymentEvent>;
}
