import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getConfiguredPaymentProvider } from "../../../lib/payments";
import { createSupabaseAdminClient } from "../../../lib/supabase-admin";
import { PaymentProviderError } from "../../../lib/payments/provider";
import type { CheckoutSession } from "../../../lib/payments/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Keep this hard-disabled until server-side delivery and tax calculations exist.
// Do not replace with an environment toggle: a configuration mistake must not
// permit charging the customer an incomplete order total.
function checkoutPricingReady(): boolean {
  return false;
}

type CheckoutBody = {
  items?: Array<{ product_id: string; quantity: number }>;
  shipping?: {
    recipientName?: string;
    phone?: string;
    city?: string;
    district?: string;
    addressLine1?: string;
    addressLine2?: string;
    postalCode?: string;
    notes?: string;
  };
};

export async function POST(request: NextRequest) {
  try {
    // Fail closed until delivery and tax totals are calculated and reviewed server-side.
    if (!checkoutPricingReady()) {
      return NextResponse.json(
        { error: "إتمام الطلب غير متاح بعد. سنفعّله بعد احتساب رسوم التوصيل والضرائب وإظهار الإجمالي النهائي قبل الدفع." },
        { status: 503 }
      );
    }
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return NextResponse.json({ error: "يلزم تسجيل الدخول لإتمام الطلب." }, { status: 401 });

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) throw new Error("Supabase public configuration is missing");
    const authClient = createClient(url, anon, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return NextResponse.json({ error: "جلسة الدخول غير صالحة." }, { status: 401 });

    const body = await request.json() as CheckoutBody;
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
      return NextResponse.json({ error: "سلة المشتريات غير صالحة." }, { status: 400 });
    }
    for (const item of body.items) {
      if (!item || !/^[0-9a-f-]{36}$/i.test(item.product_id) ||
          !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
        return NextResponse.json({ error: "يوجد منتج أو كمية غير صالحة." }, { status: 400 });
      }
    }

    const shipping = body.shipping;
    const recipientName = shipping?.recipientName?.trim() ?? "";
    const phone = shipping?.phone?.trim() ?? "";
    const city = shipping?.city?.trim() ?? "";
    const district = shipping?.district?.trim() ?? "";
    const addressLine1 = shipping?.addressLine1?.trim() ?? "";
    const addressLine2 = shipping?.addressLine2?.trim() ?? "";
    const postalCode = shipping?.postalCode?.trim() ?? "";
    const notes = shipping?.notes?.trim() ?? "";
    if (recipientName.length < 2 || recipientName.length > 100 ||
        !/^\+?[0-9]{8,15}$/.test(phone) ||
        city.length < 2 || city.length > 80 ||
        district.length < 2 || district.length > 80 ||
        addressLine1.length < 5 || addressLine1.length > 240 ||
        addressLine2.length > 240 || !/^[0-9]{5}$/.test(postalCode) || notes.length > 500) {
      return NextResponse.json({ error: "أكمل بيانات التوصيل السعودية بشكل صحيح، بما فيها الرمز البريدي المكوّن من خمسة أرقام." }, { status: 400 });
    }

    const email = authData.user.email;
    if (!email) return NextResponse.json({ error: "أضف بريدًا إلكترونيًا إلى حسابك أولًا." }, { status: 400 });
    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.role !== "customer") {
      return NextResponse.json({ error: "الشراء متاح من حساب عميل معتمد." }, { status: 403 });
    }

    const idempotencyKey = request.headers.get("idempotency-key") ?? "";
    if (!/^[0-9a-f-]{16,64}$/i.test(idempotencyKey)) {
      return NextResponse.json({ error: "معرّف الطلب غير صالح." }, { status: 400 });
    }
    const { data: created, error: orderError } = await admin.rpc("wisal_create_pending_order", {
      p_customer_id: authData.user.id,
      p_items: body.items,
      p_currency: "SAR",
      p_idempotency_key: idempotencyKey,
      p_shipping_details: {
        recipient_name: recipientName,
        recipient_phone: phone,
        city,
        district,
        address_line1: addressLine1,
        address_line2: addressLine2 || null,
        postal_code: postalCode,
        delivery_notes: notes || null,
      },
    }).single();
    if (orderError) throw orderError;
    const order = created as { order_id: string; total_amount: number; payment_id: string; reused: boolean };

    const { data: payment, error: paymentReadError } = await admin.from("payments")
      .select("metadata,status").eq("id", order.payment_id).single();
    if (paymentReadError || !payment) {
      await admin.rpc("wisal_fail_checkout", { p_payment_id: order.payment_id });
      throw paymentReadError ?? new Error("Payment record was not found");
    }
    const existingUrl = (payment.metadata as Record<string, unknown> | null)?.checkout_url;
    if (order.reused && payment.status !== "pending") {
      return NextResponse.json({ error: "محاولة الدفع السابقة انتهت. ابدأ طلبًا جديدًا." }, { status: 409 });
    }
    if (order.reused && payment.status === "pending" && typeof existingUrl === "string") {
      return NextResponse.json({ orderId: order.order_id, checkoutUrl: existingUrl, reused: true });
    }
    if (order.reused) {
      return NextResponse.json({ error: "طلب الدفع السابق قيد المراجعة. لا تنشئ طلبًا مكررًا؛ أعد المحاولة لاحقًا." }, { status: 409 });
    }

    const nameParts = recipientName.split(/\s+/);
    const firstName = nameParts[0] || recipientName;
    const lastName = nameParts.slice(1).join(" ") || firstName;
    let session: CheckoutSession;
    try {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
      if (!siteUrl) throw new PaymentProviderError("NEXT_PUBLIC_SITE_URL must be configured", true);
      const base = new URL(siteUrl);
      if (base.protocol !== "https:" && base.hostname !== "localhost") {
        throw new PaymentProviderError("Checkout site URL must use HTTPS", true);
      }
      const provider = getConfiguredPaymentProvider();
      session = await provider.createCheckoutSession({
        orderId: order.order_id,
        amountMinor: Math.round(Number(order.total_amount) * 100),
        currency: "SAR",
        customerEmail: email,
        customerFirstName: firstName,
        customerLastName: lastName,
        customerPhone: phone,
        customerCountry: "SA",
        returnUrl: (() => { const returnUrl = new URL("/payment/return", base); returnUrl.searchParams.set("orderId", order.order_id); return returnUrl.toString(); })(),
        notificationUrl: new URL("/api/payments/paymob/webhook", base).toString(),
        idempotencyKey,
      });
    } catch (providerError) {
      if (providerError instanceof PaymentProviderError && providerError.safeToReleaseStock) {
        await admin.rpc("wisal_fail_checkout", { p_payment_id: order.payment_id });
      }
      throw providerError;
    }

    const { error: updateError } = await admin.from("payments").update({
      metadata: {
        ...(payment?.metadata as Record<string, unknown> ?? {}),
        client_reference: idempotencyKey,
        checkout_url: session.redirectUrl,
        paymob_intention_id: session.providerSessionId,
        paymob_order_id: session.providerOrderId,
      },
      updated_at: new Date().toISOString(),
    }).eq("id", order.payment_id);
    if (updateError) {
      return NextResponse.json({
        error: "تعذر حفظ جلسة الدفع بأمان. لم نعرض رابط الدفع؛ لا تكرر الطلب حتى تتم مراجعة المحاولة.",
        orderId: order.order_id,
        paymentPendingReview: true,
      }, { status: 503 });
    }
    return NextResponse.json({ orderId: order.order_id, checkoutUrl: session.redirectUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout could not be created";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
