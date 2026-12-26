import { getPaymentRuntimeConfig } from "./config";
import type { PaymentProvider } from "./provider";

/** Fail closed until a provider-specific adapter is implemented and verified. */
export function getConfiguredPaymentProvider(): PaymentProvider {
  const config = getPaymentRuntimeConfig();
  if (!config.provider) throw new Error("Payment provider is not configured");
  throw new Error(`Payment provider "${config.provider}" has no verified adapter installed yet`);
}
