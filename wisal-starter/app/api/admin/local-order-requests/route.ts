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

async function requireAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { error: NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 }) };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { error: NextResponse.json({ error: "إعدادات Supabase غير مكتملة." }, { status: 503 }) };
  const auth = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return { error: NextResponse.json({ error: "جلسة الدخول غير صالحة." }, { status: 401 }) };
  const admin = createSupabaseAdminClient();
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role").eq("id", data.user.id).maybeSingle();
  if (profileError) return { error: NextResponse.json({ error: "تعذر التحقق من الصلاحية." }, { status: 500 }) };
  if (profile?.role !== "admin") return { error: NextResponse.json({ error: "هذه الوظيفة مخصصة لإدارة وِصال." }, { status: 403 }) };
  return { admin };
}

export async function GET(request: NextRequest) {
  const access = await requireAdmin(request);
  if ("error" in access) return access.error;
  const { data, error } = await access.admin.from("local_order_requests")
    .select("id,customer_id,request_type,request_description,quantity,preferred_merchant,city,district,delivery_address,customer_phone,status,admin_notes,created_at,updated_at")
    .order("created_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "تعذر تحميل الطلبات. تأكد من تطبيق ترحيل طلبات حولك في Supabase." }, { status: 503 });
  return NextResponse.json({ requests: data ?? [] });
}

export async function PATCH(request: NextRequest) {
  const access = await requireAdmin(request);
  if ("error" in access) return access.error;
  let body: { id?: string; status?: RequestStatus; adminNotes?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "بيانات التحديث غير صالحة." }, { status: 400 }); }
  if (!body.id || !/^[0-9a-f-]{36}$/i.test(body.id) ||
      !body.status || !statuses.includes(body.status) ||
      (body.adminNotes !== undefined && (typeof body.adminNotes !== "string" || body.adminNotes.length > 2000))) {
    return NextResponse.json({ error: "راجع حالة الطلب والملاحظات." }, { status: 400 });
  }
  const { data, error } = await access.admin.from("local_order_requests")
    .update({ status: body.status, admin_notes: body.adminNotes?.trim() || null, updated_at: new Date().toISOString() })
    .eq("id", body.id)
    .select("id,status,admin_notes,updated_at").maybeSingle();
  if (error) return NextResponse.json({ error: "تعذر تحديث الطلب. تحقق من وجود جدول طلبات حولك." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "الطلب غير موجود." }, { status: 404 });
  return NextResponse.json({ request: data });
}
