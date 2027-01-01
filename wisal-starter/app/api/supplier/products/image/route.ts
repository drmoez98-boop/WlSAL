import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type ImageKind = { mime: "image/jpeg" | "image/png" | "image/webp"; extension: "jpg" | "png" | "webp" };

function detectImage(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", extension: "jpg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return { mime: "image/png", extension: "png" };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { mime: "image/webp", extension: "webp" };
  }
  return null;
}

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

const MAX_MULTIPART_BODY_BYTES = MAX_IMAGE_BYTES + 64 * 1024;

async function readLimitedFormData(request: NextRequest): Promise<FormData | "too_large" | null> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^multipart\\/form-data\\s*;\\s*boundary=/i.test(contentType)) return null;
  const declaredLength = request.headers.get("content-length");
  if (declaredLength) {
    if (!/^\\d+$/.test(declaredLength)) return null;
    if (Number(declaredLength) > MAX_MULTIPART_BODY_BYTES) return "too_large";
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
      if (totalBytes > MAX_MULTIPART_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return "too_large";
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return await new Response(bytes, { headers: { "content-type": contentType } }).formData();
  } catch {
    return null;
  }
}


export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return fail("سجّل الدخول أولًا.", 401);

    const form = await readLimitedFormData(request);
    if (form === "too_large") return fail("حجم طلب الصورة أكبر من الحد المسموح.", 413);
    if (!form) return fail("أرسل الصورة بصيغة multipart/form-data صالحة.", 400);
    const productId = form.get("productId");
    const file = form.get("image");
    if (typeof productId !== "string" || !/^[0-9a-f-]{36}$/i.test(productId) || !(file instanceof File)) {
      return fail("بيانات الصورة أو المنتج غير صالحة.", 400);
    }
    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return fail("يجب ألا يتجاوز حجم الصورة 5 ميجابايت.", 413);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = detectImage(bytes);
    if (!kind || file.type !== kind.mime) {
      return fail("نوع الصورة غير مدعوم أو لا يطابق محتوى الملف. استخدم JPEG أو PNG أو WebP.", 415);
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
    if (profileError) return fail("تعذر التحقق من صلاحية الحساب.", 503);
    if (!profile || !["customer", "supplier"].includes(profile.role)) return fail("هذه الخدمة متاحة للشركاء فقط.", 403);

    const { data: supplier, error: supplierError } = await admin
      .from("suppliers").select("id,status,business_type")
      .eq("user_id", authData.user.id).maybeSingle();
    if (supplierError) return fail("تعذر التحقق من بيانات الشريك.", 503);
    if (!supplier || supplier.status !== "approved" ||
      !["marketplace_supplier", "restaurant", "grocery"].includes(supplier.business_type)) {
      return fail("رفع الصور متاح للشركاء المعتمدين فقط.", 403);
    }

    const { data: product, error: productError } = await admin
      .from("products").select("id,supplier_id,is_active")
      .eq("id", productId).eq("supplier_id", supplier.id).maybeSingle();
    if (productError) return fail("تعذر التحقق من المنتج.", 503);
    if (!product || product.is_active) return fail("لا يمكن إرفاق صورة بهذا المنتج.", 404);

    const objectPath = supplier.id + "/" + product.id + "/" + crypto.randomUUID() + "." + kind.extension;
    const { error: uploadError } = await admin.storage.from("product-drafts").upload(objectPath, bytes, {
      contentType: kind.mime,
      cacheControl: "3600",
      upsert: false,
    });
    if (uploadError) {
      console.error("WISAL supplier image upload failed", uploadError);
      return fail("تعذر رفع الصورة. تحقق من إعداد مساحة الصور وحاول مجددًا.", 503);
    }

    const { error: updateError } = await admin.from("products")
      .update({ draft_image_path: objectPath })
      .eq("id", product.id).eq("supplier_id", supplier.id);
    if (updateError) {
      await admin.storage.from("product-drafts").remove([objectPath]);
      console.error("WISAL supplier image path save failed", updateError);
      return fail("تعذر ربط الصورة بالمنتج.", 503);
    }

    return NextResponse.json({
      draftImagePath: objectPath,
      message: "تم رفع الصورة إلى مساحة المراجعة الخاصة. لن تظهر للعملاء قبل اعتماد الإدارة.",
    }, { status: 201 });
  } catch (error) {
    console.error("WISAL supplier image upload unexpected error", error);
    return fail("حدث خطأ غير متوقع أثناء رفع الصورة.", 500);
  }
}
