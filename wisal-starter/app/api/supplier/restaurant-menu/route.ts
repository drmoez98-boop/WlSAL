import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_384;
const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

type MenuKind = "section" | "item" | "option_group" | "option_choice";
type MenuTable =
  | "restaurant_menu_sections"
  | "restaurant_menu_items"
  | "restaurant_menu_option_groups"
  | "restaurant_menu_option_choices";

const tableByKind: Record<MenuKind, MenuTable> = {
  section: "restaurant_menu_sections",
  item: "restaurant_menu_items",
  option_group: "restaurant_menu_option_groups",
  option_choice: "restaurant_menu_option_choices",
};

const fieldsByKind: Record<MenuKind, readonly string[]> = {
  section: ["name", "description", "sort_order", "is_active"],
  item: ["section_id", "name", "description", "base_price", "image_url", "preparation_minutes", "sort_order", "is_available"],
  option_group: ["menu_item_id", "name", "is_required", "min_selections", "max_selections", "sort_order", "is_active"],
  option_choice: ["option_group_id", "name", "additional_price", "sort_order", "is_available"],
};

async function readJson(request: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const length = request.headers.get("content-length");
    if (length && /^\d+$/.test(length) && Number(length) > MAX_BODY_BYTES) return null;
    const reader = request.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function validValue(kind: MenuKind, field: string, value: unknown): boolean {
  if (field === "name") {
    const max = kind === "section" || kind === "option_group" || kind === "option_choice" ? 100 : 160;
    return typeof value === "string" && value.trim().length >= 1 && value.trim().length <= max;
  }
  if (field === "description") return value === null || (typeof value === "string" && value.length <= (kind === "item" ? 1200 : 500));
  if (["section_id", "menu_item_id", "option_group_id"].includes(field)) return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);
  if (["sort_order", "preparation_minutes", "min_selections", "max_selections"].includes(field)) {
    return Number.isSafeInteger(value) && Number(value) >= (field === "preparation_minutes" || field === "max_selections" ? 1 : 0) &&
      (field === "preparation_minutes" ? Number(value) <= 240 : field === "min_selections" || field === "max_selections" ? Number(value) <= 20 : true);
  }
  if (["base_price"].includes(field)) return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1_000_000;
  if (["additional_price"].includes(field)) return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1_000_000;
  if (["is_active", "is_available", "is_required"].includes(field)) return typeof value === "boolean";
  if (field === "image_url") {
    if (value === null) return true;
    if (typeof value !== "string" || value.length > 2048) return false;
    try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; }
    catch { return false; }
  }
  return false;
}

function cleanPayload(kind: MenuKind, input: Record<string, unknown>, includeRequired: boolean) {
  const payload: Record<string, unknown> = {};
  for (const field of fieldsByKind[kind]) {
    if (!(field in input)) continue;
    if (!validValue(kind, field, input[field])) return null;
    payload[field] = typeof input[field] === "string" && field === "name"
      ? (input[field] as string).trim()
      : input[field];
  }
  if (includeRequired) {
    const required = kind === "section" ? ["name"] :
      kind === "item" ? ["section_id", "name", "base_price"] :
      kind === "option_group" ? ["menu_item_id", "name"] :
      ["option_group_id", "name"];
    if (required.some((field) => !(field in payload))) return null;
  }
  return Object.keys(payload).length ? payload : null;
}

async function authenticate(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return { response: fail("سجّل الدخول أولًا.", 401) };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) };
  const authClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) return { response: fail("جلسة الدخول غير صالحة.", 401) };

  const admin = createSupabaseAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  if (profileError) return { response: fail("تعذر التحقق من الحساب حاليًا.", 503) };
  if (!profile || !["supplier", "customer"].includes(profile.role)) {
    return { response: fail("هذه الخدمة متاحة للشركاء المعتمدين فقط.", 403) };
  }
  const { data: supplier, error: supplierError } = await admin
    .from("suppliers").select("id,status,business_type").eq("user_id", data.user.id).maybeSingle();
  if (supplierError) return { response: fail("تعذر التحقق من ملكية المطعم حاليًا.", 503) };
  if (!supplier || supplier.status !== "approved" || supplier.business_type !== "restaurant") {
    return { response: fail("إدارة القائمة متاحة للمطاعم المعتمدة فقط.", 403) };
  }
  return { admin, restaurantId: supplier.id };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticate(request);
    if ("response" in auth) return auth.response;
    const { admin, restaurantId } = auth;
    const [sections, items, groups, choices] = await Promise.all([
      admin.from("restaurant_menu_sections").select("*").eq("restaurant_id", restaurantId).order("sort_order"),
      admin.from("restaurant_menu_items").select("*").eq("restaurant_id", restaurantId).order("sort_order"),
      admin.from("restaurant_menu_option_groups").select("*").eq("restaurant_id", restaurantId).order("sort_order"),
      admin.from("restaurant_menu_option_choices").select("*").eq("restaurant_id", restaurantId).order("sort_order"),
    ]);
    const result = [sections, items, groups, choices];
    if (result.some((entry) => entry.error)) return fail("تعذر تحميل قائمة المطعم حاليًا.", 503);
    return NextResponse.json({
      sections: sections.data ?? [],
      items: items.data ?? [],
      optionGroups: groups.data ?? [],
      optionChoices: choices.data ?? [],
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("WISAL restaurant menu GET failed", error);
    return fail("حدث خطأ غير متوقع.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
      return fail("يجب إرسال البيانات بصيغة JSON.", 415);
    }
    const auth = await authenticate(request);
    if ("response" in auth) return auth.response;
    const body = await readJson(request);
    if (!body || !["section", "item", "option_group", "option_choice"].includes(String(body.kind))) {
      return fail("نوع عنصر القائمة أو البيانات غير صالح.", 400);
    }
    const kind = body.kind as MenuKind;
    const payload = cleanPayload(kind, body, true);
    if (!payload) return fail("راجع الحقول المطلوبة وقيمها.", 400);
    const { data, error } = await auth.admin.from(tableByKind[kind])
      .insert({ ...payload, restaurant_id: auth.restaurantId })
      .select("*").single();
    if (error || !data) return fail("تعذر حفظ عنصر القائمة. تحقق من ارتباط القسم والوجبة والخيارات.", 400);
    return NextResponse.json({ entry: data }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("WISAL restaurant menu POST failed", error);
    return fail("حدث خطأ غير متوقع.", 500);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
      return fail("يجب إرسال البيانات بصيغة JSON.", 415);
    }
    const auth = await authenticate(request);
    if ("response" in auth) return auth.response;
    const body = await readJson(request);
    if (!body || !["section", "item", "option_group", "option_choice"].includes(String(body.kind)) ||
        typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) {
      return fail("معرّف العنصر أو نوعه غير صالح.", 400);
    }
    const kind = body.kind as MenuKind;
    const payload = cleanPayload(kind, body, false);
    if (!payload) return fail("لا توجد حقول صالحة للتحديث.", 400);
    const { data, error } = await auth.admin.from(tableByKind[kind])
      .update(payload).eq("id", body.id).eq("restaurant_id", auth.restaurantId)
      .select("*").maybeSingle();
    if (error) return fail("تعذر تحديث عنصر القائمة.", 400);
    if (!data) return fail("العنصر غير موجود ضمن قائمتك.", 404);
    return NextResponse.json({ entry: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("WISAL restaurant menu PATCH failed", error);
    return fail("حدث خطأ غير متوقع.", 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!/^application\\/json(?:\\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
      return fail("يجب إرسال البيانات بصيغة JSON.", 415);
    }
    const auth = await authenticate(request);
    if ("response" in auth) return auth.response;
    const body = await readJson(request);
    if (!body || !["section", "item", "option_group", "option_choice"].includes(String(body.kind)) ||
        typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) {
      return fail("معرّف العنصر أو نوعه غير صالح.", 400);
    }
    const kind = body.kind as MenuKind;
    const { data, error } = await auth.admin.from(tableByKind[kind])
      .delete().eq("id", body.id).eq("restaurant_id", auth.restaurantId)
      .select("id").maybeSingle();
    if (error) return fail("تعذر حذف عنصر القائمة.", 400);
    if (!data) return fail("العنصر غير موجود ضمن قائمتك.", 404);
    return NextResponse.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("WISAL restaurant menu DELETE failed", error);
    return fail("حدث خطأ غير متوقع.", 500);
  }
}
