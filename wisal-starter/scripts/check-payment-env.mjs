const mode = process.env.PAYMENT_MODE || "sandbox";
const liveEnabled = process.env.PAYMENT_LIVE_ENABLED === "true";
const provider = (process.env.PAYMENT_PROVIDER || "").trim();

try {
  if (mode !== "sandbox" && mode !== "live") throw new Error("PAYMENT_MODE must be sandbox or live");
  if (mode === "live" && !liveEnabled) throw new Error("Live mode requires PAYMENT_LIVE_ENABLED=true");
  if (mode === "live" && !provider) throw new Error("Live mode requires PAYMENT_PROVIDER");
  if (mode === "live" && process.env.VERCEL_ENV !== "production") throw new Error("Live mode is allowed only in Vercel Production");
  if (mode === "sandbox" && liveEnabled) throw new Error("Live-payment switch must remain disabled in sandbox");
  console.log("Payment environment guard: PASS");
  console.log(JSON.stringify({ mode, provider: provider || "(not selected)", liveEnabled }, null, 2));
} catch (error) {
  console.error("Payment environment guard: FAIL");
  console.error(error.message);
  process.exitCode = 1;
}
