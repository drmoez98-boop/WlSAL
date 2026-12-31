import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";
import { createSupabaseServerClient } from "../../../../../lib/supabase/server";
import { retrieveTapSandboxCharge } from "../../../../../lib/payments/tap-client.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirectToOrders(request: NextRequest, state: "processing" | "failed" | "unverified") {
  const target = new URL("/orders", request.url);
  target.searchParams.set("payment", state);
  return NextResponse.redirect(target);
}

export async function GET(request: NextRequest) {
  try {
    const chargeId = request.nextUrl.searchParams.get("tap_id") ?? "";
    if (!/^chg_[A-Za-z0-9]+$/.test(chargeId)) return redirectToOrders(request, "unverified");

    const sessionClient = await createSupabaseServerClient();
    const { data: authData, error: authError } = await sessionClient.auth.getUser();
    if (authError || !authData.user) return redirectToOrders(request, "unverified");

    const charge = await retrieveTapSandboxCharge({ chargeId });
    if (charge.liveMode || charge.currency !== "SAR" || charge.id !== chargeId) {
      return redirectToOrders(request, "unverified");
    }

    const reference = charge.reference as Record<string, unknown> | null;
    const orderId = typeof reference?.order === "string" ? reference.order : "";
    const idempotencyKey = typeof reference?.idempotent === "string" ? reference.idempotent : "";
    if (!orderId || !idempotencyKey) return redirectToOrders(request, "unverified");

    const admin = createSupabaseAdminClient();
    const { data: intent, error } = await admin
      .from("payment_intents")
      .select("customer_id,order_id,amount_minor,currency,environment,idempotency_key,provider_charge_id")
      .eq("idempotency_key", idempotencyKey)
      .eq("order_id", orderId)
      .maybeSingle();

    if (error || !intent || intent.customer_id !== authData.user.id ||
        intent.environment !== "sandbox" || intent.currency !== "SAR" ||
        intent.provider_charge_id !== chargeId ||
        Number(intent.amount_minor) !== Math.round(Number(charge.amount) * 100)) {
      return redirectToOrders(request, "unverified");
    }

    // A browser redirect is never payment proof. Only the signed server webhook
    // is allowed to transition the payment intent or confirm the order.
    const failed = ["FAILED", "DECLINED", "CANCELLED", "RESTRICTED", "VOID", "TIMEDOUT", "ABANDONED"].includes(charge.status);
    return redirectToOrders(request, failed ? "failed" : "processing");
  } catch (error) {
    console.error("WISAL Tap redirect verification failed", error);
    return redirectToOrders(request, "unverified");
  }
}
