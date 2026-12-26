export type PaymentMode = "sandbox" | "live";
export type PaymobRegion = "EGY" | "KSA" | "OMN" | "UAE";
export type PaymentRuntimeConfig = {
  mode: PaymentMode; provider: string; liveEnabled: boolean;
  paymobRegion: PaymobRegion; paymobBaseUrl: string;
  paymobSecretKey: string; paymobPublicKey: string;
  paymobIntegrationId: number; paymobHmacSecret: string;
};
const REGION_URLS: Record<PaymobRegion, string> = {
  EGY: "https://accept.paymob.com", KSA: "https://ksa.paymob.com",
  OMN: "https://oman.paymob.com", UAE: "https://uae.paymob.com",
};
export function getPaymentRuntimeConfig(env: NodeJS.ProcessEnv = process.env): PaymentRuntimeConfig {
  const mode = env.PAYMENT_MODE ?? "sandbox";
  if (mode !== "sandbox" && mode !== "live") throw new Error("PAYMENT_MODE must be sandbox or live");
  const liveEnabled = env.PAYMENT_LIVE_ENABLED === "true";
  if (mode === "live" && !liveEnabled) throw new Error("Live payments are locked: PAYMENT_LIVE_ENABLED must be true");
  if (mode === "live" && env.VERCEL_ENV !== "production") throw new Error("Live payments are allowed only in the Vercel Production environment");
  const provider = (env.PAYMENT_PROVIDER ?? "paymob").trim().toLowerCase();
  if (provider !== "paymob") throw new Error("Only Paymob is configured as the initial payment provider");

  // Never silently route a Saudi-riyal checkout through the Egypt endpoint.
  const regionValue = (env.PAYMOB_REGION ?? "").trim().toUpperCase();
  if (!regionValue || !(regionValue in REGION_URLS)) {
    throw new Error("PAYMOB_REGION must be explicitly set to the region of the approved Paymob merchant account (KSA for the initial Saudi launch)");
  }
  const region = regionValue as PaymobRegion;
  const secretKey = env.PAYMOB_SECRET_KEY ?? "", publicKey = env.PAYMOB_PUBLIC_KEY ?? "";
  const hmacSecret = env.PAYMOB_HMAC_SECRET ?? "";
  const integrationId = Number(env.PAYMOB_INTEGRATION_ID ?? "");
  if (mode === "live" && (!secretKey.startsWith("sk_live_") || !publicKey.startsWith("pk_live_"))) throw new Error("Live mode requires Paymob live secret and public keys");
  if (mode === "sandbox" && secretKey && !secretKey.startsWith("sk_test_")) throw new Error("Sandbox mode only accepts a Paymob test secret key");
  if (mode === "sandbox" && publicKey && !publicKey.startsWith("pk_test_")) throw new Error("Sandbox mode only accepts a Paymob test public key");
  if (mode === "live" && (!Number.isSafeInteger(integrationId) || integrationId <= 0 || !hmacSecret)) throw new Error("Live mode requires Paymob integration ID and HMAC secret");
  return { mode, provider, liveEnabled, paymobRegion: region, paymobBaseUrl: REGION_URLS[region],
    paymobSecretKey: secretKey, paymobPublicKey: publicKey, paymobIntegrationId: integrationId, paymobHmacSecret: hmacSecret };
}
