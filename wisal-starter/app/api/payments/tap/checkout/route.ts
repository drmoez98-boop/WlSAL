import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";
import { createTapSandboxCharge, retrieveTapSandboxCharge } from "../../../../../lib/payments/tap-client.mjs";
import { getTapSandboxConfig } from "../../../../../lib/payments/tap-webhook.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Hard fail closed until verified server-side delivery and tax pricing is implemented.
// Keep this independent of environment flags so configuration cannot enable incomplete charges.
function checkoutPricingReady(): boolean {
  return false;
}

const MAX_BODY_BYTES = 8192;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function readLimitedText(request: NextRequest): Promise<string | "too_large" | null> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength) {
    if (!/^\d+$/.test(declaredLength)) return null;
    if (Number(declaredLength) > MAX_BODY_BYTES) return "too_large";
  }
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return "too_large";
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}


function toMinorUnits(value: unknown): number {
  if (typeof value !== "string" && typeof value !== "number") throw new TypeError("Invalid SAR amount");
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new TypeError("Invalid SAR amount");
  const [whole, fraction = ""] = raw.split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result) || result <= 0) throw new TypeError("Invalid SAR amount");
  return result;
}

export async function POST(request: NextRequest) {
  try {
    if (!checkoutPricingReady()) {
      return fail("إتمام الطلب متوقف حتى اعتماد احتساب التوصيل والضرائب وإظهار الإجمالي النهائي.", 503);
    }
    if (process.env.WISAL_CHECKOUT_MODE !== "sandbox") {
      return fail("WISAL checkout is disabled until sandbox mode is explicitly configured.", 503);
    }
    getTapSandboxConfig();
    if (!process.env.TAP_MERCHANT_ID) return fail("Tap sandbox merchant ID is not configured.", 503);

    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
      return fail("Checkout requests must use JSON.", 415);
    }
    const rawBody = await readLimitedText(request);
    if (rawBody === "too_large") return fail("Checkout request is too large.", 413);
    if (!rawBody) return fail("Invalid checkout JSON.", 400);

    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fail("Invalid checkout request.", 400);
      body = parsed as Record<string, unknown>;
    } catch {
      return fail("Invalid checkout JSON.", 400);
    }

    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
    if (!UUID.test(orderId) || firstName.length < 1 || firstName.length > 80 || lastName.length < 1 || lastName.length > 80) {
      return fail("Order ID and customer name are required.", 400);
    }

    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return fail("Sign in before checkout.", 401);

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !anonKey) return fail("Customer authentication is unavailable.", 503);
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: "Bearer " + token } },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user || !authData.user.email) return fail("Your customer session is invalid.", 401);

    const admin = createSupabaseAdminClient();
    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id,customer_id,total_amount,status,payment_status")
      .eq("id", orderId)
      .maybeSingle();
    if (orderError) {
      console.error("WISAL checkout: order lookup failed", orderError);
      return fail("Unable to verify this order.", 503);
    }
    if (!order || order.customer_id !== authData.user.id) return fail("Order not found.", 404);
    if (order.status !== "pending" || order.payment_status === "paid") return fail("This order is not available for checkout.", 409);

    const { data: items, error: itemsError } = await admin
      .from("order_items")
      .select("product_id,supplier_id,quantity,unit_price")
      .eq("order_id", orderId);
    if (itemsError) {
      console.error("WISAL checkout: order item lookup failed", itemsError);
      return fail("Unable to verify order items.", 503);
    }
    if (!items?.length || items.length > 40) return fail("Order items are missing or invalid.", 409);

    const lineItems = [];
    let itemsTotalMinor = 0;
    for (const item of items) {
      if (!item.product_id || !item.supplier_id || !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
        return fail("Order contains an invalid item.", 409);
      }
      const unitAmountMinor = toMinorUnits(item.unit_price);
      const lineTotal = unitAmountMinor * item.quantity;
      if (!Number.isSafeInteger(lineTotal) || !Number.isSafeInteger(itemsTotalMinor + lineTotal)) {
        return fail("Order amount is outside the supported range.", 409);
      }
      itemsTotalMinor += lineTotal;
      lineItems.push({
        productId: item.product_id,
        supplierId: item.supplier_id,
        quantity: item.quantity,
        unitAmountMinor,
      });
    }

    const amountMinor = toMinorUnits(order.total_amount);
    // Until the approved delivery/tax quote service is connected, do not charge an order
    // whose total contains anything beyond the recorded product-line snapshots.
    if (itemsTotalMinor !== amountMinor) {
      return fail("This order needs a verified delivery and tax quote before checkout.", 409);
    }

    const { data: intents, error: intentsError } = await admin
      .from("payment_intents")
      .select("id,status,idempotency_key,provider_charge_id,checkout_url,amount_minor")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });
    if (intentsError) {
      console.error("WISAL checkout: payment intent lookup failed", intentsError);
      return fail("Unable to verify payment status.", 503);
    }
    const latest = intents?.[0];
    if (latest?.status === "captured" || latest?.status === "partially_refunded" || latest?.status === "refunded") {
      return fail("This order already has a captured payment.", 409);
    }
    if (latest && !["pending", "initiated", "failed", "expired"].includes(latest.status)) {
      return fail("This payment attempt requires administrative review.", 409);
    }
    if (latest?.status === "initiated" && !latest.provider_charge_id) {
      return fail("An initiated payment is awaiting server reconciliation.", 409);
    }
    if (latest && Number(latest.amount_minor) !== amountMinor) return fail("Stored payment amount does not match the order.", 409);

    if (latest?.status === "initiated" && latest.provider_charge_id) {
      const existing = await retrieveTapSandboxCharge({ chargeId: latest.provider_charge_id });
      const existingReference = existing.reference as Record<string, unknown> | null;
      if (existing.liveMode || existing.currency !== "SAR" ||
          Number(existing.amount).toFixed(2) !== (amountMinor / 100).toFixed(2) ||
          existingReference?.order !== orderId ||
          existingReference?.idempotent !== latest.idempotency_key) {
        return fail("Existing Tap payment does not match the order.", 409);
      }
      if (existing.status === "CAPTURED") {
        return NextResponse.json({ status: "verification_pending" }, { status: 202 });
      }
      if (latest.checkout_url && ["INITIATED", "IN_PROGRESS", "PENDING"].includes(existing.status)) {
        return NextResponse.json({ status: "initiated", checkoutUrl: latest.checkout_url });
      }
      return fail("An existing payment attempt requires verification before retry.", 409);
    }

    const attempt = (intents?.length ?? 0) + 1;
    const idempotencyKey = latest?.status === "pending"
      ? latest.idempotency_key
      : "wisal:" + orderId + ":payment:" + attempt;
    let intentId = latest?.status === "pending" ? latest.id : undefined;

    if (!intentId) {
      const { data: inserted, error: insertError } = await admin
        .from("payment_intents")
        .insert({
          order_id: orderId,
          customer_id: authData.user.id,
          provider: "tap",
          environment: "sandbox",
          currency: "SAR",
          amount_minor: amountMinor,
          idempotency_key: idempotencyKey,
          status: "pending",
          order_snapshot: {
            orderId,
            customerId: authData.user.id,
            currency: "SAR",
            amountMinor,
            deliveryAmountMinor: 0,
            taxAmountMinor: 0,
            items: lineItems,
          },
        })
        .select("id")
        .single();
      if (insertError || !inserted) {
        console.error("WISAL checkout: payment intent insert failed", insertError);
        return fail("Unable to create a secure payment attempt.", 503);
      }
      intentId = inserted.id;
    }
    if (!intentId) return fail("Unable to resolve a payment attempt.", 503);

    try {
      const charge = await createTapSandboxCharge({
        orderId,
        amount: (amountMinor / 100).toFixed(2),
        idempotencyKey,
        destinations: undefined,
        customer: { first_name: firstName, last_name: lastName, email: authData.user.email },
      });

      const status = ["INITIATED", "IN_PROGRESS", "PENDING"].includes(charge.status)
        ? "initiated"
        : ["FAILED", "DECLINED", "CANCELLED", "RESTRICTED", "VOID", "TIMEDOUT", "ABANDONED"].includes(charge.status)
          ? "failed"
          : "pending";

      const { error: updateError } = await admin
        .from("payment_intents")
        .update({
          provider_charge_id: charge.id,
          checkout_url: charge.checkoutUrl,
          status,
        })
        .eq("id", intentId);
      if (updateError) {
        console.error("WISAL checkout: payment intent update failed", updateError);
        return fail("Payment was created but its record needs server reconciliation.", 503);
      }

      const { error: orderUpdateError } = await admin.from("orders")
        .update({ payment_status: status === "failed" ? "failed" : "pending" })
        .eq("id", orderId);
      if (orderUpdateError) {
        console.error("WISAL checkout: order payment status update failed", orderUpdateError);
        return fail("Payment was created but order status needs server reconciliation.", 503);
      }

      if (status === "failed") return fail("Tap could not initiate this payment.", 402);
      if (status === "pending" || !charge.checkoutUrl) {
        return NextResponse.json({ status: "verification_pending" }, { status: 202 });
      }
      return NextResponse.json({ status: "initiated", checkoutUrl: charge.checkoutUrl });
    } catch (error) {
      // Keep the same pending intent and idempotency key after an ambiguous timeout:
      // a retry must recover the original Tap charge, not create a second one.
      console.error("WISAL checkout: Tap sandbox request failed", error);
      return fail("Tap sandbox is temporarily unavailable. Retry safely using the same order.", 503);
    }
  } catch (error) {
    console.error("WISAL checkout: unexpected server error", error);
    return fail("Checkout is temporarily unavailable.", 503);
  }
}
