import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";
import { formatMinorUnits, parseNonNegativeMoneyToMinorUnits } from "../../../../lib/money-minor-units.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 16_384;
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

async function getAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return { response: fail("سجّل الدخول بحساب الإدارة.", 401) } as const;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) } as const;

  const auth = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: "Bearer " + token } },
  });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return { response: fail("جلسة الدخول غير صالحة.", 401) } as const;

  try {
    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    if (profileError) {
      console.error("WISAL admin products: role lookup failed", profileError);
      return { response: fail("تعذر التحقق من صلاحية الحساب.", 503) } as const;
    }
    if (profile?.role !== "admin") return { response: fail("غير مصرح لك بتنفيذ هذا الإجراء.", 403) } as const;
    return { admin } as const;
  } catch (error) {
    console.error("WISAL admin products: service configuration failed", error);
    return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) } as const;
  }
}

async function readLimitedJson(request: NextRequest): Promise<unknown | "too_large" | null> {
  try {
    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) return "too_large";
    const reader = request.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return "too_large";
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const auth = await getAdmin(request);
  if ("response" in auth) return auth.response;
  try {
    const [suppliers, products] = await Promise.all([
      auth.admin.from("suppliers")
        .select("id,user_id,store_name,business_type,city,country,phone,description,status,created_at")
        .order("created_at", { ascending: false }),
      auth.admin.from("products")
        .select("id,supplier_id,name,description,price,supplier_supply_price,shipping_cost,customs_cost,other_costs,wisal_margin,customer_price,storefront_name,storefront_description,storefront_image_url,draft_image_path,stock,is_active,created_at")
        .order("created_at", { ascending: false }),
    ]);
    if (suppliers.error || products.error) {
      console.error("WISAL admin products: list failed", suppliers.error ?? products.error);
      return fail("تعذر تحميل بيانات الإدارة حاليًا.", 503);
    }
    return NextResponse.json({ suppliers: suppliers.data ?? [], products: products.data ?? [] });
  } catch (error) {
    console.error("WISAL admin products: unexpected list error", error);
    return fail("حدث خطأ غير متوقع.", 500);
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await getAdmin(request);
  if ("response" in auth) return auth.response;
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
    return fail("أرسل بيانات التحديث بصيغة JSON.", 415);
  }
  const body = await readLimitedJson(request);
  if (body === "too_large") return fail("حجم البيانات أكبر من المسموح.", 413);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("بيانات التحديث غير صالحة.", 400);

  const input = body as Record<string, unknown>;
  const action = input.action;
  try {
    if (action === "supplier_status") {
      const id = typeof input.supplierId === "string" ? input.supplierId : "";
      const status = typeof input.status === "string" ? input.status : "";
      if (!UUID.test(id) || !["pending", "approved", "rejected"].includes(status)) {
        return fail("راجع معرّف المورد والحالة المطلوبة.", 400);
      }
      if (status === "approved") {
        const { data: candidate, error: candidateError } = await auth.admin.from("suppliers")
          .select("id,business_type").eq("id", id).maybeSingle();
        if (candidateError) return fail("تعذر التحقق من نشاط الشريك.", 503);
        if (!candidate) return fail("الشريك غير موجود.", 404);
        if (![ "marketplace_supplier", "restaurant" ].includes(candidate.business_type)) {
          return fail("اعتماد النشاط مؤجل خارج نطاق إطلاق وِصال الحالي.", 409);
        }
      }
      const { data, error } = await auth.admin.from("suppliers")
        .update({ status })
        .eq("id", id)
        .select("id,status")
        .maybeSingle();
      if (error) {
        console.error("WISAL admin products: supplier status update failed", error);
        return fail("تعذر تحديث حالة المورد.", 503);
      }
      if (!data) return fail("المورد غير موجود.", 404);
      return NextResponse.json({ supplier: data });
    }

    if (action === "product_active") {
      const id = typeof input.productId === "string" ? input.productId : "";
      if (!UUID.test(id) || typeof input.isActive !== "boolean") return fail("بيانات نشر المنتج غير صالحة.", 400);
      const { data: current, error: currentError } = await auth.admin.from("products")
        .select("id,supplier_id,customer_price").eq("id", id).maybeSingle();
      if (currentError) return fail("تعذر التحقق من بيانات المنتج.", 503);
      if (!current) return fail("المنتج غير موجود.", 404);
      if (input.isActive) {
        const { data: supplier, error: supplierError } = await auth.admin.from("suppliers")
          .select("id,status,business_type").eq("id", current.supplier_id).maybeSingle();
        if (supplierError) return fail("تعذر التحقق من اعتماد الشريك.", 503);
        if (!supplier || supplier.status !== "approved" ||
            !["marketplace_supplier", "restaurant"].includes(supplier.business_type)) {
          return fail("لا يمكن نشر منتجات شريك غير معتمد أو خارج أنشطة الإطلاق.", 409);
        }
        if (current.customer_price === null || Number(current.customer_price) <= 0) {
          return fail("أكمل تسعير المنتج قبل نشره.", 409);
        }
      }
      const { data, error } = await auth.admin.from("products")
        .update({ is_active: input.isActive }).eq("id", id).select("id,is_active").maybeSingle();
      if (error) return fail("تعذر تحديث حالة نشر المنتج.", 503);
      if (!data) return fail("المنتج غير موجود.", 404);
      return NextResponse.json({ product: data });
    }

    if (action === "product_pricing") {
      const id = typeof input.productId === "string" ? input.productId : "";
      const fields = ["shippingCost", "customsCost", "otherCosts", "wisalMargin"] as const;
      const amounts = fields.map((field) => input[field]);
      const amountMinorUnits = amounts.map(parseNonNegativeMoneyToMinorUnits);
      if (!UUID.test(id) || amounts.some((value) => typeof value !== "number") || amountMinorUnits.some((value) => value === null)) {
        return fail("قيم التكاليف والهامش غير صالحة. استخدم مبلغًا لا يتجاوز منزلتين عشريتين.", 400);
      }
      const storefrontName = typeof input.storefrontName === "string" ? input.storefrontName.trim() : "";
      const storefrontDescription = input.storefrontDescription === null ? null
        : typeof input.storefrontDescription === "string" ? input.storefrontDescription.trim() : null;
      const imageUrl = input.storefrontImageUrl === null || input.storefrontImageUrl === "" ? null
        : typeof input.storefrontImageUrl === "string" ? input.storefrontImageUrl.trim() : null;
      if (!storefrontName || storefrontName.length > 160 ||
          (storefrontDescription !== null && storefrontDescription.length > 2000) ||
          (imageUrl !== null && imageUrl.length > 2048)) {
        return fail("راجع اسم العرض والوصف ورابط الصورة.", 400);
      }
      if (imageUrl) {
        let parsed: URL;
        try { parsed = new URL(imageUrl); } catch { return fail("رابط صورة العرض غير صالح.", 400); }
        if (parsed.protocol !== "https:") return fail("يجب أن يستخدم رابط الصورة HTTPS.", 400);
      }

      const { data: current, error: currentError } = await auth.admin.from("products")
        .select("id,supplier_supply_price").eq("id", id).maybeSingle();
      if (currentError) return fail("تعذر تحميل سعر التوريد الداخلي.", 503);
      const supplierSupplyMinor = parseNonNegativeMoneyToMinorUnits(current?.supplier_supply_price);
      if (!current || supplierSupplyMinor === null || supplierSupplyMinor <= 0) return fail("سعر توريد المنتج غير مسجل أو غير صالح.", 409);
      const [shippingCostMinor, customsCostMinor, otherCostsMinor, wisalMarginMinor] = amountMinorUnits as number[];
      const customerPriceMinor = supplierSupplyMinor + shippingCostMinor + customsCostMinor + otherCostsMinor + wisalMarginMinor;
      if (!Number.isSafeInteger(customerPriceMinor) || customerPriceMinor <= 0) return fail("سعر البيع الناتج غير صالح.", 400);

      const { data, error } = await auth.admin.from("products").update({
        shipping_cost: formatMinorUnits(shippingCostMinor),
        customs_cost: formatMinorUnits(customsCostMinor),
        other_costs: formatMinorUnits(otherCostsMinor),
        wisal_margin: formatMinorUnits(wisalMarginMinor),
        customer_price: formatMinorUnits(customerPriceMinor),
        storefront_name: storefrontName,
        storefront_description: storefrontDescription || null,
        storefront_image_url: imageUrl,
      }).eq("id", id).select("id,customer_price,shipping_cost,customs_cost,other_costs,wisal_margin,storefront_name,storefront_description,storefront_image_url").maybeSingle();
      if (error) {
        console.error("WISAL admin products: pricing update failed", error);
        return fail("تعذر حفظ تسعير المنتج.", 503);
      }
      if (!data) return fail("المنتج غير موجود.", 404);
      return NextResponse.json({ product: data });
    }

    return fail("نوع عملية الإدارة غير معروف.", 400);
  } catch (error) {
    console.error("WISAL admin products: unexpected update error", error);
    return fail("تعذر معالجة التحديث.", 500);
  }
}
