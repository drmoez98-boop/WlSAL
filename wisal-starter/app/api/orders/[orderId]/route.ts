import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: { orderId: string } }
) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(context.params.orderId)) {
    return NextResponse.json({ error: "رقم الطلب غير صالح." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return NextResponse.json({ error: "خدمة الطلبات غير متاحة." }, { status: 503 });

  const client = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: authData, error: authError } = await client.auth.getUser(token);
  if (authError || !authData.user) return NextResponse.json({ error: "جلسة الدخول غير صالحة." }, { status: 401 });

  const { data, error } = await client.from("orders")
    .select("id,status,payment_status,total_amount,currency,paid_at")
    .eq("id", context.params.orderId)
    .eq("customer_id", authData.user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "تعذر قراءة حالة الطلب." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "الطلب غير موجود لهذا الحساب." }, { status: 404 });
  return NextResponse.json({ order: data });
}
