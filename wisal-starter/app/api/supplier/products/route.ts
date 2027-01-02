import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_384;
const allowedBusinessTypes = ["marketplace_supplier", "restaurant"] as const;

type ProductBody = {
  categoryId?: unknown;
  name?: unknown;
  description?: unknown;
  price?: unknown;
  stock?: unknown;
  imageUrl?: unknown;
};

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

function parseNumericInput(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return Number.NaN;
}

async function readLimitedJson(request: NextRequest): Promise<unknown | null | "too_large"> {
  try {
    const declaredLength = request.headers.get("content-length");
    if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > MAX_BODY_BYTES) return "too_large";

    const reader = request.body?.getReader();
    if (!reader) return null;

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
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


export async function GET(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return fail("سجّل الدخول لعرض منتجات متجرك.", 401);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) return fail("الخدمة غير متاحة مؤقتًا.", 503);

    const authClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return fail("جلسة الدخول غير صالحة.", 401);

    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (profileError) return fail("تعذر التحقق من صلاحية الحساب حاليًا.", 503);
    if (!profile || !["customer", "supplier"].includes(profile.role)) {
      return fail("هذه الخدمة متاحة لحسابات الشركاء فقط.", 403);
    }

    const { data: supplier, error: supplierError } = await admin
      .from("suppliers")
      .select("id,status,business_type")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (supplierError) return fail("تعذر التحقق من ملكية المتجر حاليًا.", 503);
    if (!supplier) return fail("لم نعثر على متجر مرتبط بهذا الحساب.", 403);
    if (supplier.status !== "approved") return fail("عرض منتجات المتجر متاح بعد اعتماد النشاط من الإدارة.", 403);
    if (!allowedBusinessTypes.includes(supplier.business_type as (typeof allowedBusinessTypes)[number])) {
      return fail("نوع النشاط غير متاح ضمن أنشطة إطلاق وِصال الحالية.", 403);
    }

    const { data: products, error: productsError } = await admin
      .from("products")
      .select("id,name,description,price,stock,image_url,category_id,is_active,created_at")
      .eq("supplier_id", supplier.id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (productsError) {
      console.error("WISAL supplier product list failed", productsError);
      return fail("تعذر تحميل منتجات متجرك حاليًا.", 503);
    }

    return NextResponse.json(
      { products: products ?? [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("WISAL supplier product list unexpected error", error);
    return fail("حدث خطأ غير متوقع.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!/^application\/json(?:\s*;|$)/i.test(contentType.trim())) {
      return fail("يجب إرسال بيانات المنتج بصيغة JSON.", 415);
    }
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return fail("سجّل الدخول أولًا لإضافة منتج.", 401);

    const bodyValue = await readLimitedJson(request);
    if (bodyValue === "too_large") return fail("حجم بيانات المنتج أكبر من المسموح.", 413);
    if (!bodyValue || typeof bodyValue !== "object" || Array.isArray(bodyValue)) {
      return fail("بيانات المنتج غير صالحة.", 400);
    }

    const body = bodyValue as ProductBody;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const price = parseNumericInput(body.price);
    const stock = parseNumericInput(body.stock);
    const categoryId = typeof body.categoryId === "string" && body.categoryId.trim()
      ? body.categoryId.trim()
      : null;
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";

    if (
      name.length < 2 || name.length > 160 ||
      (body.description !== undefined && body.description !== null && typeof body.description !== "string") ||
      (body.imageUrl !== undefined && body.imageUrl !== null && typeof body.imageUrl !== "string") ||
      (body.categoryId !== undefined && body.categoryId !== null && typeof body.categoryId !== "string") ||
      description.length > 1200 ||
      !Number.isFinite(price) || price <= 0 ||
      !Number.isSafeInteger(stock) || stock < 0
    ) {
      return fail("أدخل اسمًا صحيحًا وسعرًا أكبر من صفر وكمية مخزون صحيحة.", 400);
    }

    let normalizedImageUrl: string | null = null;
    if (imageUrl) {
      if (imageUrl.length > 2048) return fail("رابط صورة المنتج أطول من المسموح.", 400);
      try {
        const parsed = new URL(imageUrl);
        if (![ "http:", "https:" ].includes(parsed.protocol) || parsed.username || parsed.password) {
          throw new Error("invalid URL");
        }
        normalizedImageUrl = parsed.toString();
      } catch {
        return fail("رابط صورة المنتج غير صالح.", 400);
      }
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      console.error("WISAL supplier product: public Supabase configuration is missing");
      return fail("الخدمة غير متاحة مؤقتًا.", 503);
    }

    const authClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return fail("جلسة الدخول غير صالحة.", 401);

    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .maybeSingle();
    if (profileError) {
      console.error("WISAL supplier product: profile lookup failed", profileError);
      return fail("تعذر التحقق من صلاحية الحساب حاليًا.", 503);
    }
    // A partner application is represented by an owned supplier row.
    // Do not grant supplier privileges from user-editable signup metadata or profile role.
    // Customer accounts may also own an approved supplier record.
    if (!profile || !["customer", "supplier"].includes(profile.role)) {
      return fail("هذه الخدمة متاحة لحسابات الشركاء فقط.", 403);
    }

    const { data: supplier, error: supplierError } = await admin
      .from("suppliers")
      .select("id,status,business_type")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (supplierError) {
      console.error("WISAL supplier product: supplier lookup failed", supplierError);
      return fail("تعذر التحقق من بيانات الشريك حاليًا.", 503);
    }
    if (!supplier || supplier.status !== "approved") {
      return fail("إضافة المنتجات متاحة بعد اعتماد النشاط من الإدارة.", 403);
    }
    if (!allowedBusinessTypes.includes(supplier.business_type as (typeof allowedBusinessTypes)[number])) {
      return fail("نوع النشاط غير متاح لإضافة المنتجات.", 403);
    }
    if (supplier.business_type === "marketplace_supplier" && !categoryId) {
      return fail("اختيار تصنيف المنتج مطلوب.", 400);
    }

    if (categoryId) {
      const { data: category, error: categoryError } = await admin
        .from("categories")
        .select("id")
        .eq("id", categoryId)
        .eq("is_active", true)
        .maybeSingle();
      if (categoryError) {
        console.error("WISAL supplier product: category lookup failed", categoryError);
        return fail("تعذر التحقق من التصنيف حاليًا.", 503);
      }
      if (!category) return fail("التصنيف المحدد غير متاح.", 400);
    }

    const { data: product, error: insertError } = await admin
      .from("products")
      .insert({
        supplier_id: supplier.id,
        category_id: categoryId,
        name,
        description: description || null,
        price,
        supplier_supply_price: price,
        customer_price: null,
        stock,
        image_url: normalizedImageUrl,
        is_active: false,
      })
      .select("id,name,description,price,stock,image_url,is_active,created_at")
      .single();

    if (insertError || !product) {
      console.error("WISAL supplier product: insert failed", insertError);
      return fail("تعذر حفظ المنتج حاليًا. حاول مرة أخرى لاحقًا.", 503);
    }

    return NextResponse.json({
      product,
      message: "تم حفظ المنتج كمسودة غير منشورة. النشر من اختصاص إدارة وِصال.",
    }, { status: 201 });
  } catch (error) {
    console.error("WISAL supplier product: unexpected server error", error);
    return fail("حدث خطأ غير متوقع. حاول مرة أخرى لاحقًا.", 500);
  }
}
