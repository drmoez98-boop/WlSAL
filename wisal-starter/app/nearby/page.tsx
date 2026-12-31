"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export default function NearbyRequestPage() {
  const router = useRouter();
  const [requestType, setRequestType] = useState<"restaurant" | "grocery" | "other">("restaurant");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [preferredMerchant, setPreferredMerchant] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [requestId, setRequestId] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) { setMessage("الخدمة غير متصلة حاليًا. حاول لاحقًا."); return; }
    const { data, error } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (error || !token) { router.push("/account"); return; }

    setBusy(true);
    try {
      const response = await fetch("/api/local-order-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ requestType, description, quantity, preferredMerchant, city, district, address, phone }),
      });
      const result = await response.json() as { request?: { id: string }; message?: string; error?: string };
      if (!response.ok || !result.request) throw new Error(result.error ?? "تعذر إرسال الطلب.");
      setRequestId(result.request.id);
      setMessage(result.message ?? "تم استلام طلبك للمراجعة.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f4ef] px-4 py-8 text-[#183b36]">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center justify-between rounded-2xl bg-white p-5">
          <Link href="/" className="text-xl font-black">وِصال<span className="text-[#b68b3c]">.</span></Link>
          <a href="/account" className="text-sm font-bold text-[#28745d]">حساب العميل</a>
        </header>
        <section className="mt-7 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <span className="rounded-full bg-[#e7f1ed] px-3 py-2 text-xs font-bold text-[#28745d]">خدمة اطلب من حولك</span>
          <h1 className="mt-5 text-3xl font-black">لم تجد ما تبحث عنه؟ اطلبه من وِصال</h1>
          <p className="mt-3 text-sm leading-7 text-[#71817a]">اكتب الوجبة أو السلعة التي تحتاجها، وسنراجع إمكانية توفيرها من متجر مناسب في منطقتك وترتيب التوصيل عبر شريك مؤهل.</p>
          {requestId ? (
            <div className="mt-6 rounded-2xl bg-[#edf5ef] p-5">
              <p className="font-black text-[#28745d]">تم استلام طلبك</p>
              <p className="mt-2 text-sm leading-7">{message}</p>
              <p className="mt-3 break-all text-xs text-[#71817a]">رقم الطلب: {requestId}</p>
              <Link href="/" className="mt-5 inline-flex rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white">العودة إلى وِصال</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <fieldset>
                <legend className="mb-2 text-sm font-bold">ماذا تريد أن تطلب؟</legend>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    ["restaurant", "🍗 مطعم"],
                    ["grocery", "🛒 بقالة"],
                    ["other", "📦 شيء آخر"],
                  ] as const).map(([value, label]) => (
                    <button key={value} type="button" onClick={() => setRequestType(value)}
                      aria-pressed={requestType === value}
                      className={`rounded-xl border p-3 text-sm font-bold ${requestType === value ? "border-[#28745d] bg-[#e7f1ed] text-[#28745d]" : "border-[#dce4de]"}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="block text-sm font-bold">اكتب طلبك بالتفصيل
                <textarea required minLength={3} maxLength={1200} rows={3} value={description} onChange={e => setDescription(e.target.value)}
                  placeholder={requestType === "restaurant" ? "مثال: فرخة مشوية كاملة مع أرز وسلطة وثومية" : requestType === "grocery" ? "مثال: زجاجة زيت طعام 1.5 لتر، أي علامة متاحة" : "اكتب اسم السلعة ومواصفاتها"}
                  className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal"/>
              </label>
              <label className="block text-sm font-bold">الكمية أو الحجم المطلوب
                <input required maxLength={120} value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="مثال: 1 وجبة أو عبوتان"
                  className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal"/>
              </label>
              <label className="block text-sm font-bold">متجر تفضله (اختياري)
                <input maxLength={160} value={preferredMerchant} onChange={e => setPreferredMerchant(e.target.value)} placeholder="اسم المطعم أو البقالة إن كنت تعرفه"
                  className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal"/>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-bold">المدينة
                  <input required minLength={2} maxLength={80} value={city} onChange={e => setCity(e.target.value)} className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal"/>
                </label>
                <label className="text-sm font-bold">الحي
                  <input required minLength={2} maxLength={80} value={district} onChange={e => setDistrict(e.target.value)} className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal"/>
                </label>
              </div>
              <label className="block text-sm font-bold">عنوان التوصيل بالتفصيل
                <textarea required minLength={5} maxLength={300} rows={2} value={address} onChange={e => setAddress(e.target.value)} className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal"/>
              </label>
              <label className="block text-sm font-bold">رقم الجوال
                <input required type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+9665XXXXXXXX"
                  className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal"/>
              </label>
              <p className="rounded-xl bg-[#fff3d9] p-3 text-xs leading-6 text-[#795b20]">إرسال الطلب لا يعني تأكيد توفر السلعة أو قبول المتجر أو تحديد سعر التوصيل. لن يتم تحصيل أي مبلغ قبل تأكيد التوفر والسعر النهائي وإتاحة الدفع المسبق.</p>
              {message && <p role="alert" className="rounded-xl bg-[#fff3d9] p-3 text-sm">{message}</p>}
              <button disabled={busy} className="w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? "جارٍ إرسال الطلب..." : "إرسال الطلب إلى وِصال"}</button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
