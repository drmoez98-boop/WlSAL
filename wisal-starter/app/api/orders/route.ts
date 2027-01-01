import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

async function authenticate(request: NextRequest) {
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
  const { data: profile, error: profileError } = await admin
    .from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  if (profileError || !profile) return { response: fail("تعذر التحقق من صلاحية الحساب.", 503) } as const;
  return { user: data.user, role: profile.role as string, admin } as const;
}

async function readBody(request: NextRequest, maxBytes = 16_384): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("empty");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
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

// Permanent source-level release lock: even accidental Vercel environment changes
// cannot create unpaid orders or reserve inventory before the complete legal and
// operational launch review explicitly removes this guard in a reviewed code change.
function orderIntakeReady(): boolean {
  return false;
}

export async function POST(request: NextRequest) {
  // Keep both environment approvals as additional controls, but never let them
  // override the source-level release lock above.
  const CUSTOMER_ORDER_INTAKE_ENABLED =
    orderIntakeReady() &&
    process.env.WISAL_LAUNCH_APPROVED === "true" &&
    process.env.WISAL_ORDER_INTAKE_ENABLED === "true";
  if (!CUSTOMER_ORDER_INTAKE_ENABLED) {
    return fail("إنشاء الطلبات متوقف حتى اكتمال الاعتماد القانوني والتشغيلي والتسعير والدفع.", 503);
  }
  const auth = await authenticate(request);
  if ("response" in auth) return auth.response;
  if (auth.role !== "customer") return fail("إنشاء الطلب متاح لحسابات العملاء فقط.", 403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
    return fail("أرسل بيانات الطلب بصيغة JSON.", 415);
  }
  let body: unknown;
  try { body = await readBody(request); }
  catch (error) { return fail(error instanceof RangeError ? "حجم الطلب أكبر من المسموح." : "بيانات الطلب غير صالحة.", error instanceof RangeError ? 413 : 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("بيانات الطلب غير صالحة.", 400);
  const input = body as Record<string, unknown>;
  const items = input.items;
  const address = typeof input.deliveryAddress === "string" ? input.deliveryAddress.trim() : "";
  const city = typeof input.city === "string" ? input.city.trim() : "";
  const district = typeof input.district === "string" ? input.district.trim() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const requestKey = typeof input.requestKey === "string" ? input.requestKey.trim() : "";
  if (!Array.isArray(items) || items.length < 1 || items.length > 40 ||
      items.some((item) => !item || typeof item !== "object" || Array.isArray(item) ||
        !UUID.test(String((item as Record<string, unknown>).productId ?? "")) ||
        !Number.isInteger((item as Record<string, unknown>).quantity) ||
        Number((item as Record<string, unknown>).quantity) < 1 ||
        Number((item as Record<string, unknown>).quantity) > 999) ||
      address.length < 5 || address.length > 300 || city.length < 2 || city.length > 80 ||
      district.length < 2 || district.length > 80 || !/^\+?[0-9]{8,15}$/.test(phone) ||
      requestKey.length < 16 || requestKey.length > 128) {
    return fail("راجع المنتجات والكميات وبيانات التوصيل.", 400);
  }

  const { data: orderId, error } = await auth.admin.rpc("wisal_create_order_atomic", {
    p_customer_id: auth.user.id,
    p_request_key: requestKey,
    p_items: items.map((item) => ({
      product_id: (item as Record<string, unknown>).productId,
      quantity: (item as Record<string, unknown>).quantity,
    })),
    p_delivery_address: address,
    p_delivery_city: city,
    p_delivery_district: district,
    p_customer_phone: phone,
  });
  if (error || typeof orderId !== "string") {
    console.error("WISAL order creation failed", error);
    const message = error?.message ?? "";
    if (/Insufficient stock|unavailable|Stock changed/i.test(message)) return fail("أحد المنتجات غير متاح بالكمية المطلوبة. حدّث السلة وحاول مجددًا.", 409);
    return fail("تعذر إنشاء الطلب حاليًا. لم يتم خصم أي مخزون إذا فشلت العملية.", 503);
  }
  return NextResponse.json({
    orderId,
    status: "pending",
    paymentStatus: "unpaid",
    message: "تم إنشاء الطلب وحجز الكميات مؤقتًا. لم يتم تحصيل أي مبلغ؛ سيظل الطلب غير مؤكد حتى استكمال التسعير والدفع النظامي.",
  }, { status: 201 });
}

export async function GET(request: NextRequest) {
  const auth = await authenticate(request);
  if ("response" in auth) return auth.response;
  try {
    let supplierId: string | null = null;
    let query = auth.admin.from("orders")
      .select("id,customer_id,total_amount,items_subtotal,delivery_amount,tax_amount,status,payment_status,delivery_address,delivery_city,delivery_district,customer_phone,created_at,order_items(id,product_id,supplier_id,quantity,unit_price,product_name_snapshot,fulfillment_status)")
      .order("created_at", { ascending: false }).limit(100);

    if (auth.role === "customer") query = query.eq("customer_id", auth.user.id);
    else if (auth.role === "supplier") {
      const { data: supplier, error: supplierError } = await auth.admin
        .from("suppliers").select("id,status").eq("user_id", auth.user.id).maybeSingle();
      if (supplierError || !supplier || supplier.status !== "approved") return fail("حساب الشريك غير معتمد.", 403);
      supplierId = supplier.id;
      query = query.eq("payment_status", "paid");
      const { data: lines, error: linesError } = await auth.admin
        .from("order_items").select("order_id").eq("supplier_id", supplier.id).limit(500);
      if (linesError) return fail("تعذر تحميل طلبات المنشأة.", 503);
      const orderIds = (lines ?? []).map((line) => line.order_id).filter((id, index, all) => Boolean(id) && all.indexOf(id) === index);
      if (!orderIds.length) return NextResponse.json({ orders: [] });
      query = query.in("id", orderIds);
    } else if (auth.role !== "admin") return fail("غير مصرح لك بعرض الطلبات.", 403);

    const { data, error } = await query;
    if (error) {
      console.error("WISAL order list failed", error);
      return fail("تعذر تحميل الطلبات.", 503);
    }
    const orders = (data ?? []).map((order) => {
      const ownLines = auth.role === "supplier"
        ? order.order_items.filter((line: { supplier_id: string }) => line.supplier_id === supplierId)
        : order.order_items;
      if (auth.role === "supplier") {
        return {
          id: order.id,
          status: order.status,
          payment_status: order.payment_status,
          created_at: order.created_at,
          order_items: ownLines.map((line: { id: string; product_id: string; quantity: number; unit_price: number; product_name_snapshot: string | null; fulfillment_status: string }) => ({
            id: line.id,
            product_id: line.product_id,
            quantity: line.quantity,
            unit_price: line.unit_price,
            product_name_snapshot: line.product_name_snapshot,
            fulfillment_status: line.fulfillment_status,
          })),
        };
      }
      return {
        ...order,
        order_items: ownLines.map((line: { id: string; product_id: string; quantity: number; unit_price: number; product_name_snapshot: string | null; fulfillment_status: string }) => ({
          id: line.id,
          product_id: line.product_id,
          quantity: line.quantity,
          unit_price: line.unit_price,
          product_name_snapshot: line.product_name_snapshot,
          fulfillment_status: line.fulfillment_status,
        })),
      };
    });
    return NextResponse.json({ orders });
  } catch (error) {
    console.error("WISAL order list unexpected error", error);
    return fail("حدث خطأ غير متوقع.", 500);
  }
}
