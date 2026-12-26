"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type CartLine = { productId: string; quantity: number };
type StoreProduct = { id: string; name: string; price: number; image_url: string | null; stock: number | null };
const CART_KEY = "wisal-cart-v1";
const IDEMPOTENCY_KEY = "wisal-checkout-idempotency-v1";

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [shipping, setShipping] = useState({
    recipientName: "", phone: "", city: "", district: "",
    addressLine1: "", addressLine2: "", postalCode: "", notes: "",
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed)) {
        setCart(parsed.filter((x): x is CartLine =>
          x && typeof x.productId === "string" && Number.isInteger(x.quantity) && x.quantity > 0
        ));
      }
    } catch {
      setCart([]);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, loaded]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        if (active) { setMessage("المتجر غير متصل بقاعدة البيانات."); setLoading(false); }
        return;
      }
      const [sessionResult, productResult] = await Promise.all([
        supabase.auth.getSession(),
        supabase.from("wisal_storefront_products").select("id,name,price,image_url,stock"),
      ]);
      if (!active) return;
      setEmail(sessionResult.data.session?.user.email ?? "");
      if (productResult.error) setMessage("تعذر تحميل أسعار المنتجات. حدّث الصفحة.");
      else setProducts((productResult.data ?? []) as StoreProduct[]);
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  const lines = useMemo(() => cart.map((line) => {
    const product = products.find((item) => item.id === line.productId);
    return product ? { ...line, product, lineTotal: Number(product.price) * line.quantity } : null;
  }).filter((line): line is NonNullable<typeof line> => line !== null), [cart, products]);
  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);

  function updateShipping(key: keyof typeof shipping, value: string) {
    setShipping((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) { setMessage("خدمة الشراء غير متاحة حاليًا."); return; }
    if (lines.length === 0 || lines.length !== cart.length) {
      setMessage("توجد منتجات لم تعد متاحة. حدّث السلة قبل المتابعة.");
      return;
    }
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (sessionError || !token) {
      router.push("/account");
      return;
    }
    setBusy(true);
    try {
      let idempotencyKey = localStorage.getItem(IDEMPOTENCY_KEY);
      if (!idempotencyKey) {
        idempotencyKey = crypto.randomUUID();
        localStorage.setItem(IDEMPOTENCY_KEY, idempotencyKey);
      }
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          items: lines.map((line) => ({ product_id: line.productId, quantity: line.quantity })),
          shipping,
        }),
      });
      const result = await response.json() as { checkoutUrl?: string; error?: string; orderId?: string };
      if (!response.ok || !result.checkoutUrl) {
        setMessage(result.error ?? "تعذر إنشاء جلسة الدفع.");
        setBusy(false);
        return;
      }
      // Keep the cart and idempotency key until a trusted order-status flow
      // confirms payment. A browser redirect alone is not proof of payment.
      window.location.assign(result.checkoutUrl);
    } catch {
      setMessage("حدث خطأ في الاتصال. تحقق من حالة الطلب قبل إعادة المحاولة.");
      setBusy(false);
    }
  }

  function setQuantity(productId: string, quantity: number) {
    if (quantity < 1) {
      setCart((current) => current.filter((line) => line.productId !== productId));
    } else {
      setCart((current) => current.map((line) => line.productId === productId ? { ...line, quantity } : line));
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f4ef] px-4 py-8 text-[#183b36]">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between rounded-2xl bg-white p-5">
          <a href="/" className="text-xl font-black">وِصال<span className="text-[#b68b3c]">.</span></a>
          <a href="/account" className="text-sm font-bold text-[#28745d]">{email || "دخول العميل"}</a>
        </header>
        <h1 className="mt-7 text-3xl font-black">سلة المشتريات وإتمام الطلب</h1>
        <p className="mt-2 text-sm leading-7 text-[#71817a]">راجع المنتجات وأدخل عنوان التوصيل داخل المملكة العربية السعودية.</p>

        <section className="mt-5 rounded-2xl bg-white p-5">
          <h2 className="text-lg font-black">منتجات السلة</h2>
          {loading ? <p className="mt-4 text-sm text-[#71817a]">جارٍ تحميل المنتجات...</p> : lines.length === 0 ? (
            <p className="mt-4 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">سلتك فارغة أو لم تعد بعض المنتجات متاحة. <a href="/" className="font-bold text-[#28745d] underline">العودة للمتجر</a></p>
          ) : (
            <div className="mt-4 space-y-3">
              {lines.map((line) => (
                <article key={line.productId} className="flex items-center gap-3 rounded-xl border border-[#e6e9e4] p-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f1f0eb]">
                    {line.product.image_url ? <img src={line.product.image_url} alt="" className="h-full w-full object-cover" /> : "📦"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{line.product.name}</p>
                    <p className="mt-1 text-sm text-[#28745d]">{Number(line.product.price).toFixed(2)} ر.س</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setQuantity(line.productId, line.quantity - 1)} className="h-8 w-8 rounded-lg border">−</button>
                    <span className="min-w-5 text-center text-sm font-bold">{line.quantity}</span>
                    <button type="button" disabled={line.quantity >= 20 || (line.product.stock !== null && line.quantity >= line.product.stock)} onClick={() => setQuantity(line.productId, line.quantity + 1)} className="h-8 w-8 rounded-lg border disabled:opacity-40">+</button>
                  </div>
                </article>
              ))}
              <div className="flex justify-between border-t border-[#e6e9e4] pt-4 font-black">
                <span>إجمالي المنتجات</span><span>{total.toFixed(2)} ر.س</span>
              </div>
            </div>
          )}
        </section>

        <form onSubmit={submit} className="mt-5 rounded-2xl bg-white p-5">
          <h2 className="text-lg font-black">بيانات التوصيل</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {([
              ["recipientName", "اسم المستلم بالكامل", "text"],
              ["phone", "رقم الجوال مع مفتاح الدولة", "tel"],
              ["city", "المدينة", "text"],
              ["district", "الحي", "text"],
              ["addressLine1", "الشارع ورقم المبنى", "text"],
              ["addressLine2", "رقم الوحدة أو تفاصيل إضافية (اختياري)", "text"],
              ["postalCode", "الرمز البريدي (5 أرقام)", "text"],
            ] as const).map(([key, label, type]) => (
              <label key={key} className="text-sm font-bold">{label}
                <input required={key !== "addressLine2"} type={type} inputMode={key === "postalCode" || key === "phone" ? "numeric" : undefined}
                  maxLength={key === "postalCode" ? 5 : key === "phone" ? 16 : undefined}
                  value={shipping[key]} onChange={(e) => updateShipping(key, e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
              </label>
            ))}
            <label className="text-sm font-bold sm:col-span-2">ملاحظات للمندوب (اختياري)
              <textarea rows={2} maxLength={500} value={shipping.notes} onChange={(e) => updateShipping("notes", e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
            </label>
          </div>
          <p className="mt-4 rounded-xl bg-[#fff3d9] p-3 text-xs leading-6 text-[#795b20]">
            ملاحظة: رسوم الشحن والضرائب النهائية لم تُفعّل بعد في هذه النسخة. لن نعتمد الطلبات الحقيقية قبل تثبيت تكلفة التوصيل وسياسة الضرائب وظهور المبلغ النهائي بوضوح.
          </p>
          {message && <p role="alert" className="mt-4 rounded-xl bg-[#fff3d9] p-3 text-sm leading-6 text-[#795b20]">{message}</p>}
          <button disabled={busy || loading || lines.length === 0} className="mt-5 w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-50">
            {busy ? "جارٍ تجهيز الدفع..." : "المتابعة إلى الدفع"}
          </button>
          {!email && <p className="mt-3 text-center text-xs text-[#71817a]">سيُطلب منك تسجيل الدخول أو إنشاء حساب عميل قبل الدفع.</p>}
        </form>
      </div>
    </main>
  );
}
