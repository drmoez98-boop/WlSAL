"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";

type LocalRequest = {
  id: string; request_type: "restaurant" | "grocery" | "other";
  request_description: string; quantity: string; preferred_merchant: string | null;
  city: string; district: string; delivery_address: string; customer_phone: string;
  status: "pending_review" | "merchant_confirmation" | "quote_prepared" | "awaiting_customer_approval" | "cancelled" | "fulfilled";
  admin_notes: string | null; created_at: string;
};
const labels: Record<LocalRequest["status"], string> = {
  pending_review: "قيد المراجعة",
  merchant_confirmation: "التحقق من المتجر",
  quote_prepared: "تم إعداد عرض السعر",
  awaiting_customer_approval: "بانتظار موافقة العميل",
  cancelled: "ملغي",
  fulfilled: "مكتمل",
};
const types = { restaurant: "مطعم", grocery: "بقالة", other: "طلب آخر" };

export default function NearbyOperationsPage() {
  const [items, setItems] = useState<LocalRequest[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("جارٍ تحميل الطلبات...");
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) { setMessage("إعدادات الاتصال غير مكتملة."); return; }
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) { setMessage("سجّل الدخول بحساب المدير أولًا."); return; }
    const response = await fetch("/api/admin/local-order-requests", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const result = await response.json();
    if (!response.ok) { setMessage(result.error ?? "تعذر تحميل الطلبات."); return; }
    setItems(result.requests ?? []);
    setNotes(Object.fromEntries((result.requests ?? []).map((item: LocalRequest) => [item.id, item.admin_notes ?? ""])));
    setMessage(result.requests?.length ? "" : "لا توجد طلبات واردة حتى الآن.");
    setReady(true);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function update(item: LocalRequest, status: LocalRequest["status"]) {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) { setMessage("انتهت جلسة المدير. سجّل الدخول مجددًا."); return; }
    setBusy(item.id); setMessage("");
    try {
      const response = await fetch("/api/admin/local-order-requests", {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: item.id, status, adminNotes: notes[item.id] ?? "" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر تحديث الطلب.");
      setItems(current => current.map(row => row.id === item.id ? { ...row, status, admin_notes: result.request.admin_notes } : row));
      setMessage("تم تحديث حالة الطلب.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "حدث خطأ."); }
    finally { setBusy(""); }
  }

  return <main dir="rtl" className="min-h-screen bg-[#f5f4ef] px-4 py-8 text-[#183b36]">
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5">
        <div><p className="text-sm font-bold text-[#28745d]">WISAL OPERATIONS</p><h1 className="mt-1 text-2xl font-black">طلبات المطاعم والبقالة</h1><p className="mt-1 text-sm text-[#71817a]">مراجعة الطلبات الواردة ومتابعة التحقق من المتجر والتوصيل.</p></div>
        <div className="flex gap-2"><a href="/admin" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">لوحة الإدارة</a><button onClick={() => void load()} className="rounded-xl bg-[#28745d] px-4 py-2 text-sm font-bold text-white">تحديث</button></div>
      </header>
      <p className="mt-4 rounded-xl bg-white p-4 text-sm leading-7">تغيير الحالة هنا لا يؤكد توفر السلعة ولا يحصّل المال ولا يرسل سائقًا. لا تنتقل إلى «بانتظار موافقة العميل» إلا بعد التحقق من المتجر والتوصيل وتجهيز السعر النهائي.</p>
      {message && <p role="status" className="mt-4 rounded-xl bg-[#fff3d9] p-4 text-sm">{message}</p>}
      {ready && <p className="mt-4 text-sm font-bold text-[#71817a]">عدد الطلبات: {items.length}</p>}
      <section className="mt-4 space-y-4">{items.map(item => <article key={item.id} className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="text-xs font-bold text-[#28745d]">{types[item.request_type]}</span><h2 className="mt-1 text-lg font-black">{item.request_description}</h2><p className="mt-1 text-sm text-[#71817a]">الكمية: {item.quantity} · المتجر المفضل: {item.preferred_merchant || "غير محدد"}</p></div><span className="rounded-full bg-[#edf4f0] px-3 py-1 text-xs font-bold">{labels[item.status]}</span></div>
        <div className="mt-3 grid gap-2 rounded-xl bg-[#f7f8f5] p-3 text-sm sm:grid-cols-2"><p>المدينة والحي: {item.city} - {item.district}</p><p>الجوال: {item.customer_phone}</p><p className="sm:col-span-2">العنوان: {item.delivery_address}</p><p className="text-xs text-[#87928c]">تاريخ الطلب: {new Date(item.created_at).toLocaleString("ar-SA")}</p></div>
        <label className="mt-3 block text-sm font-bold">ملاحظات الإدارة<textarea rows={2} maxLength={2000} value={notes[item.id] ?? ""} onChange={event => setNotes(current => ({ ...current, [item.id]: event.target.value }))} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-2 font-normal"/></label>
        <div className="mt-3 flex flex-wrap gap-2">{(Object.keys(labels) as LocalRequest["status"][]).map(status => <button key={status} disabled={busy === item.id || status === item.status} onClick={() => void update(item, status)} className={`rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40 ${status === "cancelled" ? "border-red-200 text-red-700" : "border-[#dce4de] text-[#28745d]"}`}>{labels[status]}</button>)}</div>
      </article>)}</section>
    </div>
  </main>;
}
