"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type OrderUpdate = {
  id: string;
  order_id: string;
  event_type: string;
  customer_title: string;
  customer_message: string;
  created_at: string;
};

const dateFormatter = new Intl.DateTimeFormat("ar-SA", {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function OrdersPage() {
  const [updates, setUpdates] = useState<OrderUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");

  const loadUpdates = useCallback(async () => {
    if (!supabase) {
      setError("خدمة وِصال غير متصلة حاليًا. حاول مرة أخرى لاحقًا.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session?.user) {
      setSignedIn(false);
      setUpdates([]);
      setLoading(false);
      return;
    }

    setSignedIn(true);
    const { data, error: queryError } = await supabase
      .from("order_notification_outbox")
      .select("id,order_id,event_type,customer_title,customer_message,created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (queryError) {
      setError(
        queryError.code === "42P01" || queryError.code === "PGRST205"
          ? "خدمة متابعة الطلبات قيد التجهيز ولم تُفعّل بعد."
          : "تعذر تحميل تحديثات الطلبات. حاول مرة أخرى لاحقًا."
      );
      setUpdates([]);
    } else {
      setUpdates((data ?? []) as OrderUpdate[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadUpdates();
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      void loadUpdates();
    });
    return () => subscription.unsubscribe();
  }, [loadUpdates]);

  return (
    <main className="min-h-screen bg-[#f5f4ef] px-4 py-10 text-[#183b36]">
      <div className="mx-auto max-w-2xl">
        <a href="/" className="text-sm font-bold text-[#28745d]">← العودة إلى وِصال</a>
        <header className="mt-7 rounded-3xl bg-white p-6 shadow-sm">
          <p className="text-sm font-bold text-[#28745d]">WISAL • متابعة الطلبات</p>
          <h1 className="mt-2 text-3xl font-black">تحديثات طلباتك</h1>
          <p className="mt-3 text-sm leading-7 text-[#71817a]">
            تابع آخر مستجدات طلباتك من وِصال في مكان واحد، دون الحاجة إلى مراسلات متكررة.
          </p>
        </header>

        {loading ? (
          <p className="mt-5 rounded-2xl bg-white p-5 text-sm text-[#71817a]">جارٍ تحميل التحديثات...</p>
        ) : !signedIn ? (
          <section className="mt-5 rounded-2xl bg-white p-6">
            <h2 className="text-lg font-black">سجّل الدخول لمتابعة طلباتك</h2>
            <p className="mt-2 text-sm leading-7 text-[#71817a]">
              ستظهر هنا التحديثات المرتبطة بحسابك فقط. تسجيل دخول العملاء وعمليات الشراء لم تُفعّل بعد.
            </p>
          </section>
        ) : error ? (
          <p role="alert" className="mt-5 rounded-2xl bg-[#fff3d9] p-5 text-sm leading-7 text-[#795b20]">{error}</p>
        ) : updates.length === 0 ? (
          <section className="mt-5 rounded-2xl bg-white p-6">
            <div className="text-3xl">📦</div>
            <h2 className="mt-3 text-lg font-black">لا توجد تحديثات حتى الآن</h2>
            <p className="mt-2 text-sm leading-7 text-[#71817a]">
              عند توفر طلبات مرتبطة بحسابك، ستظهر تحديثاتها هنا.
            </p>
          </section>
        ) : (
          <section className="mt-5 rounded-2xl bg-white p-6">
            <h2 className="text-lg font-black">سجل التحديثات</h2>
            <ol className="mt-5 space-y-4">
              {updates.map((update) => (
                <li key={update.id} className="relative border-r-2 border-[#d8e8df] pr-5 pb-3 last:pb-0">
                  <span className="absolute -right-[7px] top-1 h-3 w-3 rounded-full bg-[#28745d] ring-4 ring-white" />
                  <p className="font-bold">{update.customer_title}</p>
                  <p className="mt-1 text-sm leading-7 text-[#64736c]">{update.customer_message}</p>
                  <p className="mt-2 text-xs text-[#8a9690]">
                    {dateFormatter.format(new Date(update.created_at))}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        )}

        <p className="mt-5 text-center text-xs leading-6 text-[#8a9690]">
          تظهر لك تحديثات وِصال الخاصة بك فقط. لا نعرض بيانات الموردين أو مصادر التوريد.
        </p>
      </div>
    </main>
  );
}
