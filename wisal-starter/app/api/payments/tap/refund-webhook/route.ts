import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";
import { retrieveTapSandboxRefund } from "../../../../../lib/payments/tap-client.mjs";
import { getTapSandboxConfig, verifyTapChargeWebhook } from "../../../../../lib/payments/tap-webhook.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

export async function POST(request: NextRequest) {
  try {
    if (process.env.WISAL_CHECKOUT_MODE !== "sandbox") return fail("Refund webhook is disabled.", 503);
    const config = getTapSandboxConfig();
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
      return fail("Unsupported webhook content type.", 415);
    }
    const declaredLength = request.headers.get("content-length");
    if (declaredLength && /^\\d+$/.test(declaredLength) && Number(declaredLength) > 64 * 1024) {
      return fail("Invalid webhook body size.", 413);
    }
    const reader = request.body?.getReader();
    if (!reader) return fail("Invalid webhook body size.", 413);
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 64 * 1024) {
        await reader.cancel("Webhook body exceeds size limit");
        return fail("Invalid webhook body size.", 413);
      }
      chunks.push(value);
    }
    if (total === 0) return fail("Invalid webhook body size.", 413);
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    let payload: Record<string, unknown>;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fail("Invalid refund payload.", 400);
      payload = parsed as Record<string, unknown>;
    } catch { return fail("Invalid refund JSON.", 400); }

    if (!verifyTapChargeWebhook(payload, request.headers.get("hashstring") ?? "", config.secretKey)) {
      return fail("Tap refund signature verification failed.", 401);
    }
    if (payload.object !== "refund" || payload.live_mode !== false ||
        typeof payload.id !== "string" || !payload.id.startsWith("re_") ||
        typeof payload.charge_id !== "string" || !payload.charge_id.startsWith("chg_") ||
        payload.currency !== "SAR" || typeof payload.reference !== "object" || !payload.reference) {
      return fail("Unsupported or non-sandbox Tap refund event.", 400);
    }
    const reference = payload.reference as Record<string, unknown>;
    const idempotencyKey = typeof reference.idempotent === "string" ? reference.idempotent : "";
    if (!idempotencyKey) return fail("Tap refund is missing the WISAL idempotency reference.", 400);
    const expectedMerchantId = process.env.TAP_MERCHANT_ID;
    const merchant = payload.merchant && typeof payload.merchant === "object"
      ? payload.merchant as Record<string, unknown> : null;
    if (!expectedMerchantId || merchant?.id !== expectedMerchantId) {
      return fail("Tap refund merchant identity mismatch.", 409);
    }

    const verified = await retrieveTapSandboxRefund({ refundId: payload.id });
    const verifiedReference = verified.reference as Record<string, unknown> | null;
    if (verified.liveMode || verified.merchantId !== expectedMerchantId ||
        verified.id !== payload.id || verified.chargeId !== payload.charge_id ||
        verified.currency !== "SAR" || Number(verified.amount).toFixed(2) !== Number(payload.amount).toFixed(2) ||
        verifiedReference?.idempotent !== idempotencyKey) {
      return fail("Retrieved Tap refund does not match the webhook.", 409);
    }

    const admin = createSupabaseAdminClient();
    const { data: refund, error: lookupError } = await admin.from("payment_refunds")
      .select("id,payment_intent_id,provider_charge_id,amount_minor,idempotency_key")
      .eq("idempotency_key", idempotencyKey).maybeSingle();
    if (lookupError || !refund) return fail("WISAL refund record was not found.", lookupError ? 503 : 404);
    if (refund.provider_charge_id !== verified.chargeId ||
        Number(refund.amount_minor) !== Math.round(Number(verified.amount) * 100)) {
      return fail("Tap refund does not match the WISAL refund record.", 409);
    }

    const { data: applied, error: applyError } = await admin.rpc("wisal_apply_tap_refund_event", {
      p_refund_id: refund.id,
      p_provider_refund_id: verified.id,
      p_provider_charge_id: verified.chargeId,
      p_amount_minor: refund.amount_minor,
      p_currency: "SAR",
      p_provider_status: verified.status,
      p_idempotency_key: idempotencyKey,
    });
    if (applyError) {
      console.error("WISAL refund webhook: atomic application failed", applyError);
      return fail("Refund event could not be applied.", 409);
    }
    return NextResponse.json({ received: true, result: applied });
  } catch (error) {
    console.error("WISAL refund webhook: unexpected error", error);
    return fail("Refund webhook processing is temporarily unavailable.", 503);
  }
}
