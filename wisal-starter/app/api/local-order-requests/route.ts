import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RequestBody = {
  requestType?: unknown;
  description?: unknown;
  quantity?: unknown;
  preferredMerchant?: unknown;
  city?: unknown;
  district?: unknown;
  address?: unknown;
  phone?: unknown;
};

const MAX_REQUEST_BODY_BYTES = 16_384;
const errorResponse = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

// Source-level release lock: local service requests stay closed until a reviewed
// launch-readiness change explicitly opens intake after partner, delivery and support approval.
function localRequestIntakeReady(): boolean {
  return false;
}

export async function POST(request: NextRequest) {
  // Environment approvals remain additional controls and cannot override the source lock.
  const LOCAL_REQUEST_INTAKE_ENABLED =
    localRequestIntakeReady() &&
    process.env.WISAL_LAUNCH_APPROVED === "true" &&
    process.env.WISAL_LOCAL_REQUEST_INTAKE_ENABLED === "true";
  if (!LOCAL_REQUEST_INTAKE_ENABLED) {
    return errorResponse("استقبال الطلبات المحلية متوقف حتى اكتمال اعتماد الشركاء والتوصيل والدعم والإطلاق.", 503);
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!/^application\/json(?:\s*;|$)/i.test(contentType.trim())) {
      return errorResponse("يجب إرسال بيانات الطلب بصيغة JSON.", 415);
    }
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return errorResponse("سجّل الدخول أولًا لإرسال طلبك.", 401);

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
      return errorResponse("حجم بيانات الطلب أكبر من المسموح.", 413);
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) {
      console.error("WISAL local request: public Supabase configuration is missing");
      return errorResponse("الخدمة غير متاحة مؤقتًا.", 503);
    }

    const authClient = createClient(url, anon, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return errorResponse("جلسة الدخول غير صالحة.", 401);

    let rawBody: unknown;
    try {
      const reader = request.body?.getReader();
      if (!reader) return errorResponse("بيانات الطلب غير صالحة.", 400);
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_REQUEST_BODY_BYTES) {
          await reader.cancel().catch(() => undefined);
          return errorResponse("حجم بيانات الطلب أكبر من المسموح.", 413);
        }
        chunks.push(value);
      }
      const bodyBytes = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        bodyBytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      rawBody = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes));
    } catch {
      return errorResponse("بيانات الطلب غير صالحة.", 400);
    }
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return errorResponse("بيانات الطلب غير صالحة.", 400);
    }

    const body = rawBody as RequestBody;
    const optionalMerchantValid = body.preferredMerchant === undefined ||
      body.preferredMerchant === null || typeof body.preferredMerchant === "string";
    if (
      typeof body.requestType !== "string" ||
      typeof body.description !== "string" ||
      typeof body.quantity !== "string" ||
      !optionalMerchantValid ||
      typeof body.city !== "string" ||
      typeof body.district !== "string" ||
      typeof body.address !== "string" ||
      typeof body.phone !== "string"
    ) {
      return errorResponse("بعض حقول الطلب لا تحمل نوع البيانات الصحيح.", 400);
    }

    const requestType = body.requestType;
    const description = body.description.trim();
    const quantity = body.quantity.trim();
    const preferredMerchant = typeof body.preferredMerchant === "string" ? body.preferredMerchant.trim() : "";
    const city = body.city.trim();
    const district = body.district.trim();
    const address = body.address.trim();
    const phone = body.phone.trim();

    if (
      !["restaurant", "grocery", "other"].includes(requestType) ||
      description.length < 3 || description.length > 1200 ||
      quantity.length < 1 || quantity.length > 120 ||
      preferredMerchant.length > 160 ||
      city.length < 2 || city.length > 80 ||
      district.length < 2 || district.length > 80 ||
      address.length < 5 || address.length > 300 ||
      !/^\+?[0-9]{8,15}$/.test(phone)
    ) {
      return errorResponse("راجع تفاصيل الطلب والكمية والمدينة والحي والعنوان ورقم الجوال.", 400);
    }

    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (profileError) {
      console.error("WISAL local request: profile lookup failed", profileError);
      return errorResponse("تعذر التحقق من صلاحية الحساب حاليًا.", 503);
    }
    if (!profile || profile.role !== "customer") {
      return errorResponse("هذه الخدمة متاحة لحسابات العملاء فقط.", 403);
    }

    // Atomic per-customer quota: 5 supervised requests per fixed one-hour window.
    // Fail closed if the private limiter cannot be reached; never bypass the quota.
    const { data: withinQuota, error: quotaError } = await admin.rpc("wisal_consume_local_request_quota", {
      p_user_id: authData.user.id,
      p_limit: 5,
      p_window_seconds: 3600,
    });
    if (quotaError) {
      console.error("WISAL local request: rate-limit check failed", quotaError);
      return errorResponse("تعذر التحقق من حد الطلبات حاليًا. حاول لاحقًا.", 503);
    }
    if (withinQuota !== true) {
      return NextResponse.json(
        { error: "وصلت إلى الحد المسموح من الطلبات خلال الساعة. حاول مرة أخرى لاحقًا." },
        { status: 429, headers: { "Retry-After": "3600", "Cache-Control": "no-store" } },
      );
    }

    const { data, error } = await admin.from("local_order_requests").insert({
      customer_id: authData.user.id,
      request_type: requestType,
      request_description: description,
      quantity,
      preferred_merchant: preferredMerchant || null,
      city,
      district,
      delivery_address: address,
      customer_phone: phone,
    }).select("id,status,created_at").single();

    if (error || !data) {
      console.error("WISAL local request: insert failed", error);
      return errorResponse("تعذر حفظ الطلب حاليًا. حاول مرة أخرى لاحقًا.", 503);
    }

    return NextResponse.json({
      request: data,
      message: "استلم وِصال طلبك للمراجعة. سنتحقق من توفر المتجر والتوصيل والتكلفة قبل تأكيد أي مبلغ.",
    }, { status: 201 });
  } catch (error) {
    console.error("WISAL local request: unexpected server error", error);
    return errorResponse("حدث خطأ غير متوقع. حاول مرة أخرى لاحقًا.", 500);
  }
}
