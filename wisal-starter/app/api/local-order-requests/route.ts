import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RequestBody = {
  requestType?: "restaurant" | "grocery" | "other";
  description?: string;
  quantity?: string;
  preferredMerchant?: string;
  city?: string;
  district?: string;
  address?: string;
  phone?: string;
};

export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return NextResponse.json({ error: "سجّل الدخول أولًا لإرسال طلبك." }, { status: 401 });

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) throw new Error("Supabase public configuration is missing");

    const authClient = createClient(url, anon, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return NextResponse.json({ error: "جلسة الدخول غير صالحة." }, { status: 401 });

    const body = await request.json() as RequestBody;
    const requestType = body.requestType;
    const description = body.description?.trim() ?? "";
    const quantity = body.quantity?.trim() ?? "";
    const preferredMerchant = body.preferredMerchant?.trim() ?? "";
    const city = body.city?.trim() ?? "";
    const district = body.district?.trim() ?? "";
    const address = body.address?.trim() ?? "";
    const phone = body.phone?.trim() ?? "";

    if (!["restaurant", "grocery", "other"].includes(requestType ?? "") ||
        description.length < 3 || description.length > 1200 ||
        quantity.length < 1 || quantity.length > 120 ||
        preferredMerchant.length > 160 ||
        city.length < 2 || city.length > 80 ||
        district.length < 2 || district.length > 80 ||
        address.length < 5 || address.length > 300 ||
        !/^\\+?[0-9]{8,15}$/.test(phone)) {
      return NextResponse.json({ error: "راجع تفاصيل الطلب والكمية والمدينة والحي والعنوان ورقم الجوال." }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.role !== "customer") {
      return NextResponse.json({ error: "هذه الخدمة متاحة لحسابات العملاء فقط." }, { status: 403 });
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
    if (error) throw error;

    return NextResponse.json({
      request: data,
      message: "استلم وِصال طلبك للمراجعة. سنتحقق من توفر المتجر والتوصيل والتكلفة قبل تأكيد أي مبلغ.",
    }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "تعذر إرسال الطلب.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
