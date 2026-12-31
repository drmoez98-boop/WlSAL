"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Update = {
  id: string;
  order_id: string;
  event_type: string;
  customer_title: string;
  customer_message: string;
  created_at: string;
};

export default function OrderUpdatesFeed() {
  const [updates, setUpdates] = useState<Update[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) {
      setError("خدمة التحديثات غير متاحة حاليًا.");
      setLoading(false);
      return;
    }
    const { data: session, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session.session?.user) {
      setUpdates([]);
      setLoading(false);
      setError("سجّل الدخول لعرض تحديثات طلباتك.");
      return;
    }
    const { data, error: queryError } = await supabase
      .from("order_notification_outbox")
      .select("id,order_id,event_type,customer_title,customer_message,created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (queryError) {
      setError(queryError.code === "42P01" || queryError.code === "PGRST205"
        ? "سجل تحديثات الطلبات ينتظر تفعيل ترحيل قاعدة البيانات."
        : "تعذر تحميل تحديثات الطلبات.");
      setUpdates([]);
    } else {
      setError("");
      setUpdates((data ?? []) as Update[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <section className="mt-5 rounded-2xl border border-[#e6e9e4] bg-white p-4 shadow-sm md:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">آخر تحديثات وِصال</h2>
          <p className="mt-1 text-xs text-[#71817a]">إشعارات تشغيلية مرتبطة بطلبات حسابك فقط.</p>
        </div>
        <button type="button" onClick={() => { setLoading(true); void load(); }} className="rounded-xl border border-[#dce4de] px-3 py-2 text-xs font-bold">تحديث</button>
      </div>
      {loading ? <p className="py-4 text-sm text-[#71817a]">جارٍ تحميل التحديثات...</p>
        : error ? <p role="status" className="mt-3 rounded-xl bg-[#fff3d9] p-3 text-sm text-[#795b20]">{error}</p>
        : updates.length === 0 ? <p className="mt-3 rounded-xl bg-[#f7f8f5] p-3 text-sm text-[#71817a]">لا توجد تحديثات حتى الآن.</p>
        : <ol className="mt-4 space-y-3">{updates.map((item) => (
          <li key={item.id} className="border-r-2 border-[#d8e8df] pr-4">
            <p className="font-bold">{item.customer_title}</p>
            <p className="mt-1 text-sm leading-7 text-[#64736c]">{item.customer_message}</p>
            <time className="mt-1 block text-xs text-[#8a9690]" dateTime={item.created_at}>
              {new Intl.DateTimeFormat("ar-SA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.created_at))}
            </time>
          </li>
        ))}</ol>}
    </section>
  );
}
