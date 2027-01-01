import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function validImage(bytes: Uint8Array, mime: string): boolean {
  if (mime === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  if (mime === "image/webp") return bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  return false;
}


const MAX_IMAGE_APPROVAL_BODY_BYTES = 2_048;

async function readLimitedJson(request: NextRequest): Promise<unknown | null | "too_large"> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > MAX_IMAGE_APPROVAL_BODY_BYTES) return "too_large";
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_IMAGE_APPROVAL_BODY_BYTES) {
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

export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return fail("سجّل الدخول بحساب الإدارة.", 401);

    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) return fail("أرسل بيانات الاعتماد بصيغة JSON.", 415);
    const body = await readLimitedJson(request);
    if (body === "too_large") return fail("حجم بيانات الاعتماد أكبر من المسموح.", 413);
    if (!body || typeof body !== "object" || Array.isArray(body)) return fail("بيانات الاعتماد غير صالحة.", 400);
    const input = body as { productId?: unknown };
    if (typeof input.productId !== "string" || !/^[0-9a-f-]{36}$/i.test(input.productId)) {
      return fail("معرّف المنتج غير صالح.", 400);
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) return fail("الخدمة غير متاحة مؤقتًا.", 503);
    const authClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: "Bearer " + token } },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return fail("جلسة الدخول غير صالحة.", 401);

    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (profileError) return fail("تعذر التحقق من صلاحية الإدارة.", 503);
    if (profile?.role !== "admin") return fail("اعتماد صور المنتجات من اختصاص إدارة وِصال.", 403);

    const { data: product, error: productError } = await admin
      .from("products").select("id,supplier_id,draft_image_path").eq("id", input.productId).maybeSingle();
    if (productError) return fail("تعذر تحميل بيانات المنتج.", 503);
    if (!product?.draft_image_path) return fail("لا توجد صورة بانتظار الاعتماد لهذا المنتج.", 404);

    const { data: supplier, error: supplierError } = await admin
      .from("suppliers")
      .select("id,status,business_type")
      .eq("id", product.supplier_id)
      .maybeSingle();
    if (supplierError) return fail("تعذر التحقق من أهلية الشريك.", 503);
    if (!supplier || supplier.status !== "approved" ||
      !["marketplace_supplier", "restaurant"].includes(supplier.business_type)) {
      return fail("صور الشركاء غير النشطين ضمن أنشطة الإطلاق لا يمكن نشرها.", 403);
    }

    const path = product.draft_image_path;
    const segments: string[] = path.split("/");
    if (segments.length !== 3 || segments.some((segment) => !segment || segment === "." || segment === "..") ||
      segments[0] !== product.supplier_id || segments[1] !== product.id) {
      return fail("مسار الصورة المسجل غير صالح.", 409);
    }

    const { data: source, error: downloadError } = await admin.storage.from("product-drafts").download(path);
    if (downloadError || !source) return fail("تعذر تحميل صورة المراجعة.", 503);
    const bytes = new Uint8Array(await source.arrayBuffer());
    if (bytes.length <= 0 || bytes.length > 5 * 1024 * 1024) return fail("حجم الصورة المخزنة غير صالح.", 413);
    const mime = source.type.split(";")[0].trim().toLowerCase();
    if (!validImage(bytes, mime)) return fail("محتوى الصورة لا يجتاز التحقق الأمني.", 415);

    const extension = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp";
    const publicPath = product.id + "/" + crypto.randomUUID() + "." + extension;
    const { error: publishError } = await admin.storage.from("product-images").upload(publicPath, bytes, {
      contentType: mime,
      cacheControl: "3600",
      upsert: false,
    });
    if (publishError) return fail("تعذر نشر الصورة في المساحة العامة.", 503);

    const { data: publicData } = admin.storage.from("product-images").getPublicUrl(publicPath);
    const { error: updateError } = await admin.from("products")
      .update({ storefront_image_url: publicData.publicUrl, draft_image_path: null })
      .eq("id", product.id);
    if (updateError) {
      await admin.storage.from("product-images").remove([publicPath]);
      return fail("تعذر حفظ رابط الصورة المنشورة.", 503);
    }

    await admin.storage.from("product-drafts").remove([path]);
    return NextResponse.json({
      imageUrl: publicData.publicUrl,
      message: "تم اعتماد الصورة ونشرها. لا يعني ذلك نشر المنتج أو تفعيل البيع.",
    });
  } catch (error) {
    console.error("WISAL admin image publication unexpected error", error);
    return fail("حدث خطأ غير متوقع أثناء اعتماد الصورة.", 500);
  }
}
