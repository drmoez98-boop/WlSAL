import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";
import { createTapSandboxRefund, retrieveTapSandboxRefund } from "../../../../../lib/payments/tap-client.mjs";
import { getTapSandboxConfig } from "../../../../../lib/payments/tap-webhook.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8192;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
const fail = (message: string, status: number) => NextResponse.json(
  { error: message }, { status, headers: { "Cache-Control": "no-store" } }
);

async function getAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return { response: fail("سجّل الدخول بحساب الإدارة.", 401) } as const;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) } as const;
  const auth = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return { response: fail("جلسة الدخول غير صالحة.", 401) } as const;
  try {
    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    if (profileError) return { response: fail("تعذر التحقق من صلاحية الحساب.", 503) } as const;
    if (profile?.role !== "admin") return { response: fail("غير مصرح لك بإجراء الاسترداد.", 403) } as const;
    return { admin } as const;
  } catch (error) {
    console.error("WISAL refund: admin service configuration failed", error);
    return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) } as const;
  }
}

async function readBody(request: NextRequest): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("empty");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new RangeError("large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

export async function POST(request: NextRequest) {
  if (process.env.WISAL_CHECKOUT_MODE !== "sandbox") {
    return fail("استرداد Tap التجريبي غير مفعّل.", 503);
  }
  try { getTapSandboxConfig(); }
  catch { return fail("إعدادات Tap sandbox غير مكتملة.", 503); }
  if (!process.env.TAP_MERCHANT_ID) return fail("معرّف تاجر Tap التجريبي غير مضبوط.", 503);
  const auth = await getAdmin(request);
  if ("response" in auth) return auth.response;
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
    return fail("أرسل البيانات بصيغة JSON.", 415);
  }
  let body: unknown;
  try { body = await readBody(request); }
  catch (error) { return fail(error instanceof RangeError ? "حجم الطلب أكبر من المسموح." : "بيانات الاسترداد غير صالحة.", error instanceof RangeError ? 413 : 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("بيانات الاسترداد غير صالحة.", 400);
  const input = body as Record<string, unknown>;
  const paymentIntentId = typeof input.paymentIntentId === "string" ? input.paymentIntentId : "";
  const amountMinor = typeof input.amountMinor === "number" ? input.amountMinor : Number.NaN;
  const reason = typeof input.reason === "string" ? input.reason : "";
  const idempotencyKey = typeof input.idempotencyKey === "string" ? input.idempotencyKey.trim() : "";
  if (!UUID.test(paymentIntentId) || !Number.isSafeInteger(amountMinor) || Number(amountMinor) <= 0 ||
      !["duplicate", "fraudulent", "requested_by_customer"].includes(String(reason)) ||
      !/^[A-Za-z0-9:_-]{12,128}$/.test(idempotencyKey)) {
    return fail("راجع رقم عملية الدفع والمبلغ والسبب ومفتاح منع التكرار.", 400);
  }

  try {
    const { data: reserved, error: reserveError } = await auth.admin.rpc("wisal_reserve_tap_refund", {
      p_payment_intent_id: paymentIntentId,
      p_amount_minor: amountMinor,
      p_reason: reason,
      p_idempotency_key: idempotencyKey,
    });
    if (reserveError || !reserved || typeof reserved.refund_id !== "string") {
      console.error("WISAL refund: reservation failed", reserveError);
      return fail("تعذر حجز طلب الاسترداد. لم يُرسل طلب إلى Tap.", 409);
    }

    let providerRefund;
    if (!reserved.provider_refund_id && typeof reserved.created_at === "string" &&
        Date.now() - Date.parse(reserved.created_at) > 20 * 60 * 60 * 1000) {
      return fail("تعذر استرجاع معرّف الاسترداد من Tap خلال نافذة منع التكرار؛ أوقفنا إعادة الإرسال التلقائي ويلزم إجراء مطابقة إدارية.", 409);
    }
    if (reserved.provider_refund_id) {
      providerRefund = await retrieveTapSandboxRefund({ refundId: reserved.provider_refund_id });
    } else {
      providerRefund = await createTapSandboxRefund({
        chargeId: reserved.provider_charge_id,
        amount: (Number(reserved.amount_minor) / 100).toFixed(2),
        reason: String(reason),
        idempotencyKey,
      });
    }
    const reference = providerRefund.reference as Record<string, unknown> | null;
    if (providerRefund.liveMode || providerRefund.merchantId !== process.env.TAP_MERCHANT_ID ||
        providerRefund.chargeId !== reserved.provider_charge_id ||
        providerRefund.currency !== "SAR" ||
        Math.round(Number(providerRefund.amount) * 100) !== Number(reserved.amount_minor) ||
        (reference?.idempotent !== undefined && reference.idempotent !== idempotencyKey)) {
      return fail("استجابة Tap لا تطابق طلب الاسترداد المسجل؛ يلزم التحقق الإداري.", 409);
    }

    const { data: applied, error: applyError } = await auth.admin.rpc("wisal_apply_tap_refund_event", {
      p_refund_id: reserved.refund_id,
      p_provider_refund_id: providerRefund.id,
      p_provider_charge_id: providerRefund.chargeId,
      p_amount_minor: reserved.amount_minor,
      p_currency: "SAR",
      p_provider_status: providerRefund.status,
      p_idempotency_key: idempotencyKey,
    });
    if (applyError) {
      console.error("WISAL refund: provider response awaiting reconciliation", applyError);
      return fail("وصل رد Tap لكن تعذر تثبيته محاسبيًا؛ أعد المحاولة بالمفتاح نفسه.", 503);
    }
    return NextResponse.json({
      refund: applied,
      message: providerRefund.status === "REFUNDED"
        ? "أكد Tap الاسترداد وسُجل القيد العكسي."
        : "طلب الاسترداد مسجل وينتظر اكتمال معالجة Tap. لم يُسجل كاسترداد نهائي بعد.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("WISAL refund: provider request failed", error);
    return fail("تعذر تأكيد حالة الاسترداد من Tap. أعد المحاولة بالمفتاح نفسه لتجنب التكرار.", 503);
  }
}
