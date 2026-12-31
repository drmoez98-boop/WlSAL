import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });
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
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > MAX_STATUS_BODY_BYTES) return "too_large";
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
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) return fail("أرسل بيانات التحديث بصيغة JSON.", 415);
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
    const { data, error } = await actor.admin.rpc("wisal_supplier_update_fulfillment_atomic", {
      p_order_item_id: lineId,
      p_supplier_user_id: actor.user.id,
      p_next_status: nextStatus,
    });
    if (error || !data) {
      console.error("WISAL atomic supplier fulfillment update failed", error);
      return fail("تعذر تحديث حالة التجهيز ذريًا. لم يتم اعتماد التحديث؛ حدّث الصفحة وحاول مجددًا.", 409);
    }
    return NextResponse.json({ line: data });
  }

  if (actor.role !== "admin") return fail("غير مصرح لك بتغيير حالة الطلب.", 403);
  const { data, error } = await actor.admin.rpc("wisal_admin_update_order_status_atomic", {
    p_order_id: orderId,
    p_actor_user_id: actor.user.id,
    p_next_status: nextStatus,
    p_note: note,
  });
  if (error || !data) {
    console.error("WISAL atomic order status update failed", error);
    return fail("تعذر تحديث حالة الطلب ذريًا. لم يتم اعتماد التحديث؛ حدّث القائمة وحاول مجددًا.", 409);
  }
  return NextResponse.json({ order: data });
}
