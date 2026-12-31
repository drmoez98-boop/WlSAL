import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statuses = [
  "pending_review",
  "merchant_confirmation",
  "quote_prepared",
  "awaiting_customer_approval",
  "cancelled",
  "fulfilled",
] as const;
type RequestStatus = (typeof statuses)[number];

const allowedTransitions: Record<RequestStatus, readonly RequestStatus[]> = {
  pending_review: ["merchant_confirmation", "cancelled"],
  merchant_confirmation: ["quote_prepared", "cancelled"],
  quote_prepared: ["awaiting_customer_approval", "cancelled"],
  awaiting_customer_approval: ["fulfilled", "cancelled"],
  cancelled: [],
  fulfilled: [],
};

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function getAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return { response: fail("يلزم تسجيل الدخول.", 401) } as const;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    console.error("WISAL admin local requests: public Supabase configuration missing");
    return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) } as const;
  }

  const auth = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return { response: fail("جلسة الدخول غير صالحة.", 401) } as const;

  try {
    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    if (profileError) {
      console.error("WISAL admin local requests: role lookup failed", profileError);
      return { response: fail("تعذر التحقق من صلاحية الحساب.", 503) } as const;
    }
    if (profile?.role !== "admin") return { response: fail("غير مصرح لك بتنفيذ هذا الإجراء.", 403) } as const;
    return { admin } as const;
  } catch (error) {
    console.error("WISAL admin local requests: service configuration failed", error);
    return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) } as const;
  }
}

export async function GET(request: NextRequest) {
  const auth = await getAdmin(request);
  if ("response" in auth) return auth.response;
  try {
    const { data, error } = await auth.admin
      .from("local_order_requests")
      .select("id,customer_id,request_type,request_description,quantity,preferred_merchant,city,district,delivery_address,customer_phone,status,admin_notes,created_at,updated_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      console.error("WISAL admin local requests: list failed", error);
      return fail("تعذر تحميل الطلبات حاليًا.", 503);
    }
    return NextResponse.json({ requests: data ?? [] });
  } catch (error) {
    console.error("WISAL admin local requests: unexpected list error", error);
    return fail("حدث خطأ غير متوقع.", 500);
  }
}


const MAX_PATCH_BODY_BYTES = 8_192;

async function readLimitedJson(request: NextRequest): Promise<unknown | null | "too_large"> {
  try {
    const declaredLength = request.headers.get("content-length");
    if (declaredLength && /^\\d+$/.test(declaredLength) && Number(declaredLength) > MAX_PATCH_BODY_BYTES) return "too_large";

    const reader = request.body?.getReader();
    if (!reader) return null;

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_PATCH_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return "too_large";
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await getAdmin(request);
  if ("response" in auth) return auth.response;
  const body = await readLimitedJson(request);
  if (body === "too_large") return fail("حجم البيانات أكبر من المسموح.", 413);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("بيانات التحديث غير صالحة.", 400);

  try {
    const input = body as { id?: unknown; status?: unknown; adminNotes?: unknown };
    const id = typeof input.id === "string" ? input.id : "";
    const status = input.status;
    const adminNotes = input.adminNotes === null ? null : typeof input.adminNotes === "string" ? input.adminNotes.trim() : undefined;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
        typeof status !== "string" || !statuses.includes(status as RequestStatus) ||
        adminNotes === undefined || (adminNotes !== null && adminNotes.length > 2000)) {
      return fail("راجع حالة الطلب والملاحظات.", 400);
    }

    const { data: current, error: currentError } = await auth.admin
      .from("local_order_requests")
      .select("status")
      .eq("id", id)
      .maybeSingle();
    if (currentError) {
      console.error("WISAL admin local requests: current status lookup failed", currentError);
      return fail("تعذر التحقق من حالة الطلب حاليًا.", 503);
    }
    if (!current) return fail("الطلب غير موجود.", 404);

    const currentStatus = current.status as RequestStatus;
    if (currentStatus !== status && !allowedTransitions[currentStatus]?.includes(status as RequestStatus)) {
      return fail("لا يمكن نقل الطلب من حالته الحالية إلى الحالة المطلوبة.", 409);
    }

    const { data, error } = await auth.admin
      .from("local_order_requests")
      .update({ status, admin_notes: adminNotes, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", currentStatus)
      .select("id,status,admin_notes,updated_at")
      .maybeSingle();
    if (error) {
      console.error("WISAL admin local requests: update failed", error);
      return fail("تعذر تحديث الطلب حاليًا.", 503);
    }
    if (!data) return fail("تغيرت حالة الطلب بالتزامن. حدّث القائمة وحاول مجددًا.", 409);
    return NextResponse.json({ request: data });
  } catch (error) {
    console.error("WISAL admin local requests: unexpected update error", error);
    return fail("تعذر معالجة التحديث.", 400);
  }
}
