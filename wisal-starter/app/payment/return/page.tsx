"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";

type OrderStatus = {
  id: string;
  status: string | null;
  payment_status: string | null;
  total_amount: number;
  currency: string | null;
  paid_at: string | null;
};

export default function PaymentReturnPage() {
  const [orderId, setOrderId] = useState("");
  const [order, setOrder] = useState<OrderStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setOrderId(new URLSearchParams(window.location.search).get("orderId") ?? "");
  }, []);

  async function checkStatus() {
    setMessage("");
    if (!orderId || !supabase) {
      setMessage("تعذر تحديد الطلب. سجل الدخول إلى حساب العميل ثم حاول مرة أخرى.");
      return;
    }
    setBusy(true);
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (sessionError || !token) {
      setBusy(false);
      setMessage("سجل الدخول بحساب العميل الذي أنشأ الطلب لعرض حالته.");
      return;
    }
    try {
      const response = await fetch(`/api/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json() as { order?: OrderStatus; error?: string };
      if (!response.ok || !result.order) {
        setMessage(result.error ?? "تعذر قراءة حالة الطلب.");
        setBusy(false);
        return;
      }
      setOrder(result.order);
      if (result.order.payment_status === "paid") {
        localStorage.removeItem("wisal-cart-v1");
        localStorage.removeItem("wisal-checkout-idempotency-v1");
        setMessage("تم تأكيد الدفع بنجاح. احتفظ برقم الطلب للمتابعة.");
      } else if (result.order.payment_status === "failed") {
        setMessage("لم يكتمل الدفع. يمكنك بدء محاولة جديدة بعد التأكد من عدم وجود خصم في حسابك.");
      } else {
        setMessage("لم يصل تأكيد الدفع بعد. انتظر قليلًا ثم أعد التحقق، ولا تكرر الدفع.");
      }
    } catch {
      setMessage("تعذر الاتصال بخدمة الطلبات. حاول مرة أخرى.");
    }
    setBusy(false);
  }

  function startNewAttempt() {
    localStorage.removeItem("wisal-checkout-idempotency-v1");
    window.location.assign("/checkout");
  }

  return (
    <main dir="rtl" className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-5 text-center">
      <div className="w-full rounded-3xl border border-[#e5e7eb] bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#edf4f0] text-2xl">
          {order?.payment_status === "paid" ? "✓" : "⌛"}
        </div>
        <h1 className="mt-5 text-2xl font-black text-[#183b32]">حالة طلب وِصال</h1>
        <p className="mt-3 text-sm leading-7 text-[#64736c]">
          العودة من بوابة الدفع لا تثبت نجاح العملية. حالة الطلب هنا تُقرأ من سجل وِصال بعد التحقق من إشعار مزود الدفع.
        </p>
        {orderId && <p className="mt-4 text-xs text-[#87928c]">رقم الطلب: {orderId}</p>}
        {order && (
          <div className="mt-4 rounded-xl bg-[#f7f8f5] p-4 text-sm">
            <p>قيمة الطلب: <b>{Number(order.total_amount).toFixed(2)} {order.currency ?? "SAR"}</b></p>
            <p className="mt-1">حالة الدفع: <b>{order.payment_status ?? "قيد الانتظار"}</b></p>
            <p className="mt-1">حالة الطلب: <b>{order.status ?? "قيد المراجعة"}</b></p>
          </div>
        )}
        {message && <p role="status" className="mt-4 rounded-xl bg-[#edf4f0] p-3 text-sm leading-6 text-[#486157]">{message}</p>}
        <button type="button" disabled={busy || !orderId} onClick={() => void checkStatus()} className="mt-6 w-full rounded-xl bg-[#1f5a49] px-5 py-3 font-bold text-white disabled:opacity-50">
          {busy ? "جارٍ التحقق..." : "تحقق من حالة الدفع"}
        </button>
        {order?.payment_status === "failed" && <button type="button" onClick={startNewAttempt} className="mt-3 w-full rounded-xl border border-[#cbd8d1] px-5 py-3 font-bold text-[#1f5a49]">بدء محاولة جديدة</button>}
        <a href="/" className="mt-5 inline-flex text-sm font-bold text-[#1f5a49] underline">العودة إلى وِصال</a>
      </div>
    </main>
  );
}
