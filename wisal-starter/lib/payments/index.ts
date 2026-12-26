import { getPaymentRuntimeConfig } from "./config";
import { PaymobProvider } from "./paymob";
import type { PaymentProvider } from "./provider";

export function getConfiguredPaymentProvider(): PaymentProvider {
  const config = getPaymentRuntimeConfig();
  if (config.provider !== "paymob") throw new Error("PAYMENT_PROVIDER must be paymob");
  return new PaymobProvider();
}
