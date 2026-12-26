import "server-only";
import { getPaymentRuntimeConfig } from "./config";
import { verifyPaymobTransactionHmac } from "./paymob-hmac";
import { PaymentProviderError } from "./provider";
import type { CheckoutRequest, CheckoutSession, PaymentProvider, VerifiedPaymentEvent } from "./provider";

type PaymobIntentionResponse = { id?: string; intention_order_id?: number; order_id?: number; client_secret?: string; detail?: string; message?: string };
type PaymobCallback = { type?: string; obj?: {
  id?: number; amount_cents?: number; currency?: string; success?: boolean; pending?: boolean;
  is_auth?: boolean; is_capture?: boolean; is_standalone_payment?: boolean;
  is_voided?: boolean; is_refunded?: boolean; order?: { id?: number };
} };

export class PaymobProvider implements PaymentProvider {
  readonly name = "paymob";
  async createCheckoutSession(input: CheckoutRequest): Promise<CheckoutSession> {
    let config;
    try {
      config = getPaymentRuntimeConfig();
    } catch (error) {
      throw new PaymentProviderError(error instanceof Error ? error.message : "Payment configuration is invalid", true);
    }
    if (!config.paymobSecretKey || !config.paymobPublicKey || !Number.isSafeInteger(config.paymobIntegrationId) || config.paymobIntegrationId <= 0) {
      throw new PaymentProviderError("Paymob test credentials and integration ID are required", true);
    }
    if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new PaymentProviderError("Invalid checkout amount", true);
    if (!/^[A-Z]{3}$/.test(input.currency) || !/^[A-Z]{2,3}$/.test(input.customerCountry)) {
      throw new PaymentProviderError("Invalid currency or customer country", true);
    }

    let response: Response;
    try {
      response = await fetch(`${config.paymobBaseUrl}/v1/intention/`, {
        method: "POST",
        headers: { Authorization: `Token ${config.paymobSecretKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: input.amountMinor, currency: input.currency, payment_methods: [config.paymobIntegrationId],
          items: [{ name: "WISAL order", amount: input.amountMinor, description: `Order ${input.orderId}`, quantity: 1 }],
          billing_data: { apartment: "NA", first_name: input.customerFirstName, last_name: input.customerLastName,
            street: "NA", building: "NA", phone_number: input.customerPhone, city: "NA",
            country: input.customerCountry, email: input.customerEmail, floor: "NA", state: "NA" },
          special_reference: input.idempotencyKey, notification_url: input.notificationUrl,
          redirection_url: input.returnUrl, extras: { wisal_order_id: input.orderId },
        }),
        cache: "no-store",
      });
    } catch (error) {
      // A network failure is ambiguous: Paymob may have created the intention.
      throw new PaymentProviderError(error instanceof Error ? error.message : "Paymob network request failed", false);
    }

    let data: PaymobIntentionResponse;
    try {
      data = await response.json() as PaymobIntentionResponse;
    } catch {
      throw new PaymentProviderError("Paymob returned an unreadable response; checkout needs reconciliation", false);
    }
    if (!response.ok) {
      const message = data.detail || data.message || `Paymob intention request failed (${response.status})`;
      throw new PaymentProviderError(message, response.status >= 400 && response.status < 500);
    }
    const paymobOrderId = data.intention_order_id ?? data.order_id;
    if (!data.client_secret || !data.id || !paymobOrderId) {
      throw new PaymentProviderError("Paymob response is missing client secret or order ID; checkout needs reconciliation", false);
    }
    const checkout = new URL("/unifiedcheckout/", config.paymobBaseUrl);
    checkout.searchParams.set("publicKey", config.paymobPublicKey);
    checkout.searchParams.set("clientSecret", data.client_secret);
    return {
      provider: this.name,
      providerSessionId: String(data.id),
      providerOrderId: String(paymobOrderId),
      redirectUrl: checkout.toString(),
    };
  }

  async verifyWebhook(payload: unknown, signature: string | null): Promise<VerifiedPaymentEvent> {
    const config = getPaymentRuntimeConfig();
    if (!config.paymobHmacSecret) throw new Error("PAYMOB_HMAC_SECRET is not configured");
    if (!verifyPaymobTransactionHmac(payload, signature, config.paymobHmacSecret)) throw new Error("Invalid Paymob webhook HMAC");
    const body = payload as PaymobCallback, txn = body.obj;
    if (body.type !== "TRANSACTION" || !txn?.id || !txn.order?.id || typeof txn.amount_cents !== "number" || !Number.isSafeInteger(txn.amount_cents) || !txn.currency) {
      throw new Error("Paymob webhook payload is incomplete");
    }
    const paid = txn.success === true && txn.pending === false &&
      (txn.is_capture === true || txn.is_standalone_payment === true) &&
      txn.is_voided !== true && txn.is_refunded !== true;
    return {
      provider: this.name,
      providerEventId: String(txn.id),
      providerTransactionId: String(txn.id),
      providerOrderId: String(txn.order.id),
      amountMinor: txn.amount_cents,
      currency: txn.currency,
      outcome: paid ? "paid" : txn.success === false ? "failed" : txn.is_voided === true ? "cancelled" : "pending",
    };
  }
}
