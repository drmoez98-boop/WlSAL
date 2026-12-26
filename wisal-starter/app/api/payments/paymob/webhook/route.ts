import { NextRequest, NextResponse } from "next/server";
import { getConfiguredPaymentProvider } from "../../../../../lib/payments";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const signature = request.nextUrl.searchParams.get("hmac")
      ?? request.headers.get("x-paymob-signature");
    const provider = getConfiguredPaymentProvider();
    const event = await provider.verifyWebhook(payload, signature);
    const providerOrderId = event.providerOrderId;
    if (!providerOrderId) throw new Error("Paymob order reference is missing");
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("wisal_record_paymob_event", {
      p_provider_order_id: providerOrderId,
      p_provider_transaction_id: event.providerTransactionId,
      p_amount: event.amountMinor / 100,
      p_currency: event.currency,
      p_outcome: event.outcome,
      p_event: {
        provider: event.provider,
        providerEventId: event.providerEventId,
        transactionId: event.providerTransactionId,
        outcome: event.outcome,
      },
    }).single();
    if (error) throw error;
    return NextResponse.json({ received: true, result: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Webhook verification failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
