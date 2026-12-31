import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 16_384;

async function readLimitedJson(request: NextRequest): Promise<unknown | null | "too_large"> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && /^\\d+$/.test(declaredLength) && Number(declaredLength) > MAX_BODY_BYTES) {
    return "too_large";
  }
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel("Supplier product update body exceeds size limit").catch(() => undefined);
        return "too_large";
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (totalBytes === 0) return null;
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) return fail("أرسل البيانات بصيغة JSON.", 415);
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return fail("سجّل الدخول أولًا.", 401);
    const body = await readLimitedJson(request);
    if (body === "too_large") return fail("حجم بيانات المنتج أكبر من المسموح.", 413);
    if (!body || typeof body !== "object" || Array.isArray(body)) return fail("بيانات المنتج غير صالحة.", 400);
    const { productId, name, description, price, stock, categoryId, imageUrl } = body as Record<string, unknown>;
    if (typeof productId !== "string" || !UUID.test(productId) ||
        typeof name !== "string" || name.trim().length < 2 || name.trim().length > 160 ||
        (description !== undefined && description !== null && typeof description !== "string") ||
        (typeof description === "string" && description.length > 1200) ||
        typeof price !== "number" || !Number.isFinite(price) || price <= 0 ||
        typeof stock !== "number" || !Number.isSafeInteger(stock) || stock < 0 ||
        (categoryId !== null && categoryId !== undefined && typeof categoryId !== "string") ||
        (imageUrl !== undefined && imageUrl !== null && typeof imageUrl !== "string")) return fail("راجع الاسم والسعر والمخزون وبقية البيانات.", 400);
    let normalizedImage: string | null = null;
    if (typeof imageUrl === "string" && imageUrl.trim()) {
      if (imageUrl.length > 2048) return fail("رابط الصورة أطول من المسموح.", 400);
      try { const parsed = new URL(imageUrl); if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error(); normalizedImage = parsed.toString(); }
      catch { return fail("يجب أن يكون رابط الصورة صالحًا وآمنًا HTTPS.", 400); }
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) return fail("الخدمة غير متاحة مؤقتًا.", 503);
    const auth = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: userData, error: userError } = await auth.auth.getUser(token);
    if (userError || !userData.user) return fail("جلسة الدخول غير صالحة.", 401);
    const admin = createSupabaseAdminClient();
    const { data: supplier, error: supplierError } = await admin.from("suppliers").select("id,status,business_type").eq("user_id", userData.user.id).maybeSingle();
    if (supplierError) return fail("تعذر التحقق من المتجر.", 503);
    if (!supplier || supplier.status !== "approved" || !["marketplace_supplier","restaurant","grocery"].includes(supplier.business_type)) return fail("المتجر غير معتمد أو غير متاح.", 403);
    if (supplier.business_type === "marketplace_supplier" && typeof categoryId !== "string") return fail("تصنيف المنتج مطلوب.", 400);
    if (typeof categoryId === "string") {
      const { data: category, error } = await admin.from("categories").select("id").eq("id", categoryId).eq("is_active", true).maybeSingle();
      if (error) return fail("تعذر التحقق من التصنيف.", 503);
      if (!category) return fail("التصنيف غير متاح.", 400);
    }
    const { data: existing, error: lookupError } = await admin.from("products").select("id,is_active").eq("id", productId).eq("supplier_id", supplier.id).maybeSingle();
    if (lookupError) return fail("تعذر تحميل المنتج.", 503);
    if (!existing) return fail("المنتج غير موجود في متجرك.", 404);
    // Any supplier edit returns the listing to moderation; internal retail price is cleared.
    const { data: updated, error } = await admin.from("products").update({
      name: name.trim(), description: typeof description === "string" && description.trim() ? description.trim() : null,
      price, supplier_supply_price: price, stock, category_id: typeof categoryId === "string" ? categoryId : null,
      image_url: normalizedImage, customer_price: null, is_active: false,
      storefront_name: null, storefront_description: null, storefront_image_url: null,
    }).eq("id", productId).eq("supplier_id", supplier.id).select("id,name,description,price,stock,image_url,is_active,created_at").maybeSingle();
    if (error) { console.error("WISAL supplier product update failed", error); return fail("تعذر حفظ التعديل.", 503); }
    if (!updated) return fail("لم يتم العثور على المنتج.", 404);
    return NextResponse.json({ product: updated, message: "تم تحديث المنتج وإعادته للمراجعة، ولن يظهر في المتجر حتى اعتماد الإدارة." });
  } catch (error) {
    console.error("WISAL supplier product update unexpected error", error);
    return fail("حدث خطأ غير متوقع.", 500);
  }
}
