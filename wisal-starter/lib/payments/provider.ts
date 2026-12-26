export type CheckoutRequest = {
  orderId: string;
  amountMinor: number;
  currency: string;
  customerEmail: string;
  customerFirstName: string;
  customerLastName: string;
  customerPhone: string;
  customerCountry: string;
  returnUrl: string;
  notificationUrl: string;
  idempotencyKey: string;
};
export type CheckoutSession = {
  provider: string;
  providerSessionId: string;
  redirectUrl: string;
  expiresAt?: string;
};
export type VerifiedPaymentEvent = {
  provider: string;
  providerEventId: string;
  providerTransactionId: string;
  orderId: string;
  amountMinor: number;
  currency: string;
  outcome: "paid" | "failed" | "cancelled";
};
export interface PaymentProvider {
  readonly name: string;
  createCheckoutSession(input: CheckoutRequest): Promise<CheckoutSession>;
  verifyWebhook(payload: unknown, signature: string | null): Promise<VerifiedPaymentEvent>;
}
