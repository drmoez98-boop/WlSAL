import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";
import { getTapSandboxConfig, verifyTapChargeWebhook } from "../../../../../lib/payments/tap-webhook.mjs";
import { retrieveTapSandboxCharge } from "../../../../../lib/payments/tap-client.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024;

async function readBoundedBody(request: NextRequest): Promise<string | null> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > MAX_BODY_BYTES) {
    return null;
  }
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel("Webhook body exceeds size limit");
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total === 0) return null;
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  try {
    if (process.env.WISAL_CHECKOUT_MODE !== "sandbox") {
      return fail("Tap charge webhook is disabled.", 503);
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
      return fail("Unsupported webhook content type.", 415);
    }
    let rawBody: string | null;
    try {
      rawBody = await readBoundedBody(request);
    } catch {
      return fail("Invalid webhook body encoding.", 400);
    }
    if (!rawBody) return fail("Invalid webhook body size.", 413);

    let charge: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fail("Invalid Tap webhook payload.", 400);
      charge = parsed as Record<string, unknown>;
    } catch {
      return fail("Invalid Tap webhook JSON.", 400);
    }

    const config = getTapSandboxConfig();
    const hashstring = request.headers.get("hashstring") ?? "";
    if (!verifyTapChargeWebhook(charge, hashstring, config.secretKey)) {
      return fail("Tap webhook signature verification failed.", 401);
    }

    if (charge.object !== "charge" || charge.live_mode !== false ||
        typeof charge.id !== "string" || !charge.id.startsWith("chg_") ||
        charge.currency !== "SAR" || typeof charge.reference !== "object" || !charge.reference) {
      return fail("Unsupported or non-sandbox Tap charge event.", 400);
    }

    const reference = charge.reference as Record<string, unknown>;
    const orderId = typeof reference.order === "string" ? reference.order : "";
    const idempotencyKey = typeof reference.idempotent === "string" ? reference.idempotent : "";
    if (!orderId || !idempotencyKey) return fail("Tap charge is missing WISAL references.", 400);

    const expectedMerchantId = process.env.TAP_MERCHANT_ID;
    const merchant = charge.merchant && typeof charge.merchant === "object"
      ? charge.merchant as Record<string, unknown> : null;
    const receivedMerchantId = typeof merchant?.id === "string"
      ? merchant.id
      : typeof charge.merchant_id === "string" ? charge.merchant_id : "";
    if (!expectedMerchantId || receivedMerchantId !== expectedMerchantId) {
      return fail("Tap merchant identity mismatch.", 409);
    }

    const verified = await retrieveTapSandboxCharge({ chargeId: charge.id });
    if (verified.liveMode || verified.id !== charge.id || verified.currency !== "SAR" ||
        !Number.isFinite(Number(charge.amount)) || !Number.isFinite(Number(verified.amount)) ||
        Number(verified.amount).toFixed(2) !== Number(charge.amount).toFixed(2)) {
      return fail("Retrieved Tap charge does not match the webhook.", 409);
    }
    const verifiedReference = verified.reference as Record<string, unknown> | null;
    if (verifiedReference?.order !== orderId || verifiedReference?.idempotent !== idempotencyKey) {
      return fail("Retrieved Tap charge reference mismatch.", 409);
    }

    const amount = Number(verified.amount);
    if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
      return fail("Invalid Tap SAR amount.", 400);
    }
    const payloadSha256 = createHash("sha256").update(rawBody, "utf8").digest("hex");
    const created = charge.transaction && typeof charge.transaction === "object"
      ? (charge.transaction as Record<string, unknown>).created : "";
    const eventId = [charge.id, verified.status, String(created ?? "")].join(":");

    const admin = createSupabaseAdminClient();
    const { data: intent, error: intentError } = await admin
      .from("payment_intents")
      .select("id,order_id,customer_id,amount_minor,currency,idempotency_key,provider_charge_id,status,environment")
      .eq("idempotency_key", idempotencyKey)
      .eq("order_id", orderId)
      .maybeSingle();

    if (intentError) {
      console.error("WISAL Tap webhook: payment intent lookup failed", intentError);
      return fail("Payment record lookup failed.", 503);
    }
    if (!intent) return fail("Payment record was not found.", 404);
    if (intent.environment !== "sandbox" || intent.currency !== "SAR" ||
        Number(intent.amount_minor) !== Math.round(amount * 100) ||
        (intent.provider_charge_id && intent.provider_charge_id !== charge.id)) {
      return fail("Tap charge does not match the WISAL payment record.", 409);
    }

    const { data: applied, error: applyError } = await admin.rpc("wisal_apply_tap_charge_event", {
      p_payment_intent_id: intent.id,
      p_provider_event_id: eventId,
      p_provider_charge_id: charge.id,
      p_idempotency_key: idempotencyKey,
      p_order_id: orderId,
      p_amount_minor: Math.round(amount * 100),
      p_currency: "SAR",
      p_provider_status: verified.status,
      p_payload_sha256: payloadSha256,
    });
    if (applyError) {
      console.error("WISAL Tap webhook: atomic event application failed", applyError);
      return fail("Payment event could not be applied.", 409);
    }

    return NextResponse.json({ received: true, result: applied ?? "accepted" });
  } catch (error) {
    console.error("WISAL Tap webhook: unexpected server error", error);
    return fail("Webhook processing is temporarily unavailable.", 503);
  }
}
