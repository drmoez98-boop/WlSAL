export type PaymentMode = "sandbox" | "live";
export type PaymentRuntimeConfig = { mode: PaymentMode; provider: string; liveEnabled: boolean };

export function getPaymentRuntimeConfig(env: NodeJS.ProcessEnv = process.env): PaymentRuntimeConfig {
  const mode = env.PAYMENT_MODE ?? "sandbox";
  if (mode !== "sandbox" && mode !== "live") throw new Error("PAYMENT_MODE must be sandbox or live");
  const liveEnabled = env.PAYMENT_LIVE_ENABLED === "true";
  if (mode === "live" && !liveEnabled) throw new Error("Live payments are locked: PAYMENT_LIVE_ENABLED must be true");
  const provider = (env.PAYMENT_PROVIDER ?? "").trim().toLowerCase();
  if (mode === "live" && !provider) throw new Error("A payment provider must be selected before live payments");
  return { mode, provider, liveEnabled };
}
