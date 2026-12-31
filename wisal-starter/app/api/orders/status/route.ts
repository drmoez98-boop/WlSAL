import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });
const orderTransitions: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};
const lineTransitions: Record<string, string[]> = {
  pending: ["accepted"],
  accepted: ["preparing"],
  preparing: ["ready"],
  ready: ["handed_to_courier"],
  handed_to_courier: ["completed"],
  completed: [],
  cancelled: [],
};

async function getActor(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return { response: fail("سجّل الدخول أولًا.", 401) } as const;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) } as const;
  const auth = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: "Bearer " + token } },
  });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return { response: fail("جلسة الدخول غير صالحة.", 401) } as const;
  const admin = createSupabaseAdminClient();
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role").eq("id", data.user.id).maybeSingle();
  if (profileError || !profile) return { response: fail("تعذر التحقق من الصلاحية.", 503) } as const;
  return { user: data.user, role: profile.role as string, admin } as const;
}


const MAX_STATUS_BODY_BYTES = 8_192;

async function readLimitedJson(request: NextRequest): Promise<unknown | null | "too_large"> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && /^\\d+$/.test(declaredLength) && Number(declaredLength) > MAX_STATUS_BODY_BYTES) return "too_large";
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_STATUS_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return "too_large";
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!totalBytes) return null;
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
  catch { return null; }
}

export async function PATCH(request: NextRequest) {
  const actor = await getActor(request);
  if ("response" in actor) return actor.response;
  if (!/^application\\/json(?:\\s*;|$)/i.test(request.headers.get("content-type") ?? "")) return fail("أرسل بيانات التحديث بصيغة JSON.", 415);
  const body = await readLimitedJson(request);
  if (body === "too_large") return fail("حجم بيانات التحديث أكبر من المسموح.", 413);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("بيانات التحديث غير صالحة.", 400);
  const input = body as Record<string, unknown>;
  const orderId = typeof input.orderId === "string" ? input.orderId : "";
  const lineId = typeof input.lineId === "string" ? input.lineId : "";
  const nextStatus = typeof input.status === "string" ? input.status : "";
  const note = typeof input.note === "string" ? input.note.trim().slice(0,500) : null;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    return fail("رقم الطلب غير صالح.", 400);
  }

  if (actor.role === "supplier") {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(lineId)) {
      return fail("بند الطلب غير صالح.", 400);
    }
    const { data: supplier, error: supplierError } = await actor.admin.from("suppliers")
      .select("id,status").eq("user_id", actor.user.id).maybeSingle();
    if (supplierError || !supplier || supplier.status !== "approved") return fail("حساب الشريك غير معتمد.", 403);
    const { data: line, error: lineError } = await actor.admin.from("order_items")
      .select("id,order_id,supplier_id,fulfillment_status").eq("id", lineId)
      .eq("order_id", orderId).eq("supplier_id", supplier.id).maybeSingle();
    if (lineError || !line) return fail("بند الطلب غير موجود ضمن منشأتك.", 404);
    const { data: order, error: orderError } = await actor.admin.from("orders")
      .select("payment_status").eq("id", orderId).maybeSingle();
    if (orderError || !order) return fail("تعذر التحقق من الطلب.", 503);
    if (order.payment_status !== "paid") return fail("لا يمكن بدء تجهيز الطلب قبل تأكيد الدفع.", 409);
    if (!lineTransitions[line.fulfillment_status]?.includes(nextStatus)) return fail("انتقال حالة التجهيز غير مسموح.", 409);
    const { data, error } = await actor.admin.from("order_items")
      .update({ fulfillment_status: nextStatus }).eq("id", lineId)
      .eq("supplier_id", supplier.id).eq("fulfillment_status", line.fulfillment_status)
      .select("id,fulfillment_status").maybeSingle();
    if (error || !data) return fail("تغيرت حالة البند أو تعذر حفظها. حدّث الصفحة.", 409);
    return NextResponse.json({ line: data });
  }

  if (actor.role !== "admin") return fail("غير مصرح لك بتغيير حالة الطلب.", 403);
  const { data: current, error: currentError } = await actor.admin.from("orders")
    .select("status,payment_status").eq("id", orderId).maybeSingle();
  if (currentError || !current) return fail("الطلب غير موجود.", 404);
  if (!orderTransitions[current.status]?.includes(nextStatus)) return fail("انتقال حالة الطلب غير مسموح.", 409);
  if (nextStatus !== "cancelled" && current.payment_status !== "paid") {
    return fail("لا يمكن تأكيد الطلب أو إرساله قبل إثبات الدفع.", 409);
  }
  if (nextStatus === "cancelled" && current.payment_status === "paid") {
    return fail("إلغاء الطلب المدفوع يتطلب مسار مراجعة واسترداد معتمدًا غير مفعّل بعد.", 409);
  }
  if (nextStatus === "shipped" || nextStatus === "delivered") {
    const { data: lines, error: linesError } = await actor.admin
      .from("order_items").select("fulfillment_status").eq("order_id", orderId);
    if (linesError || !lines?.length) return fail("تعذر التحقق من جاهزية بنود الطلب.", 503);
    const required = nextStatus === "shipped"
      ? lines.every((line) => ["handed_to_courier", "completed"].includes(line.fulfillment_status))
      : lines.every((line) => line.fulfillment_status === "completed");
    if (!required) {
      return fail(
        nextStatus === "shipped"
          ? "لا يمكن شحن الطلب قبل تسليم جميع بنوده إلى شركة التوصيل."
          : "لا يمكن إغلاق الطلب قبل اكتمال تسليم جميع البنود.",
        409,
      );
    }
  }

  const { data, error } = await actor.admin.from("orders")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", orderId).eq("status", current.status).eq("payment_status", current.payment_status)
    .select("id,status,payment_status").maybeSingle();
  if (error || !data) return fail("تغيرت حالة الطلب بالتزامن. حدّث القائمة.", 409);
  const { error: historyError } = await actor.admin.from("order_status_history").insert({
    order_id: orderId, actor_user_id: actor.user.id, actor_role: "admin",
    from_status: current.status, to_status: nextStatus, note,
  });
  if (historyError) console.error("WISAL order history insert failed", historyError);
  return NextResponse.json({ order: data });
}
