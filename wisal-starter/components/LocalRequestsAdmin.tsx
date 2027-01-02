"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type RequestStatus = "pending_review" | "merchant_confirmation" | "quote_prepared" | "awaiting_customer_approval" | "cancelled" | "fulfilled";
type LocalRequest = {
  id: string;
  customer_id: string;
  request_type: "restaurant" | "grocery" | "other";
  request_description: string;
  quantity: string;
  preferred_merchant: string | null;
  city: string;
  district: string;
  delivery_address: string;
  customer_phone: string;
  status: RequestStatus;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
};

const labels: Record<RequestStatus, string> = {
  pending_review: "بانتظار المراجعة",
  merchant_confirmation: "التحقق من المتجر",
  quote_prepared: "تم إعداد عرض السعر",
  awaiting_customer_approval: "بانتظار موافقة العميل",
  cancelled: "ملغي",
  fulfilled: "مكتمل تشغيليًا",
};
const typeLabels = { restaurant: "مطاعم ووجبات", grocery: "بقالة (سجل سابق)", other: "سلع أخرى" };

export default function LocalRequestsAdmin() {
  const [items, setItems] = useState<LocalRequest[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");

  const token = useCallback(async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }, []);

  const load = useCallback(async () => {
    const accessToken = await token();
    if (!accessToken) { setMessage("انتهت الجلسة. سجّل الدخول مجددًا."); setLoading(false); return; }
    try {
      const response = await fetch("/api/admin/local-order-requests", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
      const result = await response.json() as { requests?: LocalRequest[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "تعذر تحميل الطلبات.");
      setItems(result.requests ?? []);
      setNotes(Object.fromEntries((result.requests ?? []).map(item => [item.id, item.admin_notes ?? ""])));
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر تحميل الطلبات.");
    } finally { setLoading(false); }
  }, [token]);

  useEffect(() => {
    // Load requests after the admin panel mounts and the browser session is available.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function update(item: LocalRequest, status: RequestStatus) {
    const accessToken = await token();
    if (!accessToken) { setMessage("انتهت الجلسة. سجّل الدخول مجددًا."); return; }
    setBusyId(item.id);
    try {
      const response = await fetch("/api/admin/local-order-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ id: item.id, status, adminNotes: notes[item.id] ?? "" }),
      });
      const result = await response.json() as { request?: { status: RequestStatus; admin_notes: string | null }; error?: string };
      if (!response.ok || !result.request) throw new Error(result.error ?? "تعذر تحديث الطلب.");
      setItems(current => current.map(row => row.id === item.id ? { ...row, status: result.request!.status, admin_notes: result.request!.admin_notes } : row));
      setMessage("تم تحديث الطلب.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر تحديث الطلب.");
    } finally { setBusyId(""); }
  }

  return (
    <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-black">طلبات العملاء المحلية</h2><p className="mt-1 text-sm text-[#71817a]">مراجعة الطلبات وتحديث حالتها وتدوين ملاحظات داخلية للإدارة.</p></div>
        <button onClick={() => { setLoading(true); void load(); }} className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">تحديث القائمة</button>
      </div>
      <p className="mt-3 rounded-xl bg-[#fff3d9] p-3 text-xs leading-6 text-[#795b20]">هذه الطلبات طلبات استفسار وتوفير فقط؛ لا تنشئ طلب شراء مدفوعًا ولا تؤكد قبول متجر أو تحرك مندوب توصيل.</p>
      {loading ? <p className="py-6 text-sm text-[#71817a]">جارٍ تحميل الطلبات...</p> : items.length === 0 ? <p className="mt-4 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">لا توجد طلبات عملاء حتى الآن.</p> : (
        <div className="mt-4 space-y-4">
          {items.map(item => (
            <article key={item.id} className="rounded-xl border border-[#e6e9e4] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-black">{typeLabels[item.request_type]} · {item.quantity}</p><p className="mt-1 text-xs text-[#71817a]">{new Date(item.created_at).toLocaleString("ar-SA")} · {item.city} / {item.district}</p></div>
                <span className="rounded-full bg-[#edf4f0] px-3 py-1 text-xs font-bold text-[#28634f]">{labels[item.status]}</span>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{item.request_description}</p>
              {item.preferred_merchant && <p className="mt-1 text-sm">المتجر المفضل: {item.preferred_merchant}</p>}
              <div className="mt-3 grid gap-2 rounded-xl bg-[#f7f8f5] p-3 text-sm sm:grid-cols-2">
                <p>هاتف العميل: <b dir="ltr">{item.customer_phone}</b></p>
                <p>العنوان: {item.delivery_address}</p>
              </div>
              <label className="mt-3 block text-sm font-bold">ملاحظات داخلية (لا تظهر للعميل)
                <textarea rows={2} maxLength={2000} value={notes[item.id] ?? ""} onChange={event => setNotes(current => ({ ...current, [item.id]: event.target.value }))} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-2 font-normal"/>
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <select aria-label="حالة الطلب" value={item.status} onChange={event => void update(item, event.target.value as RequestStatus)} disabled={busyId === item.id} className="min-w-0 flex-1 rounded-xl border border-[#dce4de] bg-white px-3 py-2 text-sm">
                  {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <button onClick={() => void update(item, item.status)} disabled={busyId === item.id} className="rounded-xl bg-[#28745d] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busyId === item.id ? "جارٍ الحفظ..." : "حفظ الملاحظات"}</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {message && <p role="status" className="mt-4 rounded-xl bg-[#edf4f0] p-3 text-sm">{message}</p>}
    </section>
  );
}
