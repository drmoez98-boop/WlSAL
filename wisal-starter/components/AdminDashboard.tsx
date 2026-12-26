"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Supplier = {
  id: string;
  user_id: string;
  store_name: string;
  phone: string | null;
  description: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string | null;
};
type Product = {
  id: string;
  supplier_id: string;
  name: string;
  description: string | null;
  supplier_supply_price: number;
  shipping_cost: number;
  customs_cost: number;
  other_costs: number;
  wisal_margin: number;
  customer_price: number | null;
  storefront_name: string | null;
  storefront_description: string | null;
  storefront_image_url: string | null;
  stock: number | null;
  is_active: boolean | null;
  created_at: string | null;

};
type OrderFinancial = {
  id: string; total_amount: number; currency: string | null; status: string | null;
  payment_status: string | null; created_at: string | null;
  recipient_name?: string | null; recipient_phone?: string | null;
  shipping_city?: string | null; shipping_district?: string | null;
  shipping_address_line1?: string | null; shipping_address_line2?: string | null;
  shipping_postal_code?: string | null;
};
type CommissionFinancial = { id: string; commission_rate: number | null; commission_amount: number | null; status: string | null; created_at: string | null };
type PaymentFinancial = { id: string; amount: number; currency: string; provider: string; status: string; created_at: string | null };
type RefundFinancial = { id: string; amount: number; currency: string; status: string; created_at: string | null };
type PayoutFinancial = { id: string; supplier_id: string; amount: number; currency: string; status: string; created_at: string | null };

export default function AdminDashboard() {
  const [email, setEmail] = useState("wisalmarketplace@gmail.com");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderFinancial[]>([]);
  const [commissions, setCommissions] = useState<CommissionFinancial[]>([]);
  const [payments, setPayments] = useState<PaymentFinancial[]>([]);
  const [refunds, setRefunds] = useState<RefundFinancial[]>([]);
  const [payouts, setPayouts] = useState<PayoutFinancial[]>([]);
  const [financialMessage, setFinancialMessage] = useState("لم تُجهّز الجداول المالية بعد.");
  const [pricingDrafts, setPricingDrafts] = useState<Record<string, Record<string, string>>>({});
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [supplierResult, productResult, orderResult, commissionResult, paymentResult, refundResult, payoutResult] = await Promise.all([
      supabase.from("suppliers").select("id,user_id,store_name,phone,description,status,created_at").order("created_at", { ascending: false }),
      supabase.from("products").select("id,supplier_id,name,supplier_supply_price,shipping_cost,customs_cost,other_costs,wisal_margin,customer_price,storefront_name,storefront_description,storefront_image_url,stock,is_active,created_at").order("created_at", { ascending: false }),
      supabase.from("orders").select("id,total_amount,currency,status,payment_status,created_at,recipient_name,recipient_phone,shipping_city,shipping_district,shipping_address_line1,shipping_address_line2,shipping_postal_code").order("created_at", { ascending: false }).limit(10),
      supabase.from("commissions").select("id,commission_rate,commission_amount,status,created_at").order("created_at", { ascending: false }).limit(10),
      supabase.from("payments").select("id,amount,currency,provider,status,created_at").order("created_at", { ascending: false }).limit(10),
      supabase.from("refunds").select("id,order_id,amount,currency,status,created_at").order("created_at", { ascending: false }).limit(10),
      supabase.from("supplier_payouts").select("id,supplier_id,amount,currency,status,created_at").order("created_at", { ascending: false }).limit(10),
    ]);
    if (supplierResult.error || productResult.error) {
      setMessage(
        "تعذر تحميل بيانات الإدارة. تأكد من تنفيذ إعدادات صلاحيات المدير في Supabase. " +
        [supplierResult.error?.message, productResult.error?.message].filter(Boolean).join(" | ")
      );
    } else {
      setSuppliers((supplierResult.data ?? []) as Supplier[]);
      setProducts((productResult.data ?? []) as Product[]);
      setMessage("");
    }
    const financeErrors = [orderResult.error, commissionResult.error, paymentResult.error, refundResult.error, payoutResult.error].filter(Boolean);
    if (financeErrors.length) {
      setFinancialMessage("الأساس المالي لم يُفعّل في قاعدة البيانات بعد. نفّذ ترحيل الأساس المالي بعد مراجعته، ثم حدّث هذه الصفحة.");
    } else {
      setOrders((orderResult.data ?? []) as OrderFinancial[]);
      setCommissions((commissionResult.data ?? []) as CommissionFinancial[]);
      setPayments((paymentResult.data ?? []) as PaymentFinancial[]);
      setRefunds((refundResult.data ?? []) as RefundFinancial[]);
      setPayouts((payoutResult.data ?? []) as PayoutFinancial[]);
      setFinancialMessage("بيانات مالية للقراءة فقط. لا توجد عمليات دفع أو تسوية فعلية مفعّلة من هذه اللوحة.");
    }
    setLoading(false);
  }, []);

  const verifySession = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) return;
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.session.user.id)
      .maybeSingle();
    if (error) {
      setMessage("تعذر التحقق من صلاحية الحساب: " + error.message);
      return;
    }
    if (profile?.role !== "admin") {
      setMessage("هذا الحساب ليس حساب مدير وِصال. استخدم حساب الإدارة المعتمد.");
      return;
    }
    setAdmin(true);
  }, []);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setAdmin(false);
        setPassword("");
        setShowPassword(false);
        setMessage("اكتب كلمة المرور الجديدة لحساب المدير.");
        setRecoveryMode(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (admin) void loadData();
  }, [admin, loadData]);

  async function handleRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
      return;
    }
    if (password.length < 6) {
      setMessage("كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف.");
      return;
    }
    setBusyId("recovery");
    const { error } = await supabase.auth.updateUser({ password });
    setBusyId("");
    if (error) {
      setMessage("تعذر تحديث كلمة المرور: " + error.message);
      return;
    }
    setRecoveryMode(false);
    setPassword("");
    setShowPassword(false);
    setMessage("تم تحديث كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.");
  }

  async function requestPasswordReset() {
    setMessage("");
    if (!email.trim()) {
      setMessage("اكتب بريد المدير الإلكتروني أولًا.");
      return;
    }
    if (!supabase) {
      setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
      return;
    }
    setBusyId("reset");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: "https://wisal-marketplace.vercel.app/admin",
    });
    setBusyId("");
    setMessage(error
      ? "تعذر إرسال رابط الاستعادة: " + error.message
      : "إذا كان البريد مسجلًا، فستصلك رسالة لاستعادة كلمة المرور. افحص الوارد والرسائل غير المرغوب فيها.");
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
      return;
    }
    setBusyId("login");
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusyId("");
    if (error || !data.user) {
      setMessage(error?.message ?? "تعذر تسجيل الدخول.");
      return;
    }
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profileError || profile?.role !== "admin") {
      await supabase.auth.signOut();
      setMessage(profileError ? "تعذر التحقق من الصلاحية: " + profileError.message : "الحساب مسجل، لكنه ليس مفعّلًا كمدير. يجب تعيين دوره إلى admin من Supabase.");
      return;
    }
    setPassword("");
    setAdmin(true);
  }

  async function changeSupplierStatus(id: string, status: Supplier["status"]) {
    if (!supabase) return;
    setBusyId(id);
    const { error } = await supabase.from("suppliers").update({ status }).eq("id", id);
    setBusyId("");
    if (error) {
      setMessage("تعذر تحديث حالة المورد: " + error.message);
      return;
    }
    setSuppliers((current) => current.map((item) => item.id === id ? { ...item, status } : item));
    setMessage(status === "approved" ? "تم اعتماد المورد." : status === "rejected" ? "تم رفض طلب المورد." : "أعيد الطلب إلى المراجعة.");
  }

  async function toggleProduct(product: Product) {
    if (!supabase) return;
    setBusyId(product.id);
    const next = !product.is_active;
    if (next && !product.customer_price) {
      setBusyId("");
      setMessage("أدخل تكاليف المنتج وهامش وِصال واحفظ سعر العرض أولًا.");
      return;
    }
    const { error } = await supabase.rpc("wisal_admin_set_product_active", { p_product_id: product.id, p_is_active: next });
    setBusyId("");
    if (error) {
      setMessage("تعذر تحديث المنتج: " + error.message);
      return;
    }
    setProducts((current) => current.map((item) => item.id === product.id ? { ...item, is_active: next } : item));
    setMessage(next ? "تم نشر المنتج." : "تم إيقاف نشر المنتج.");
  }

  function pricingValue(product: Product, key: string, fallback: string) {
    return pricingDrafts[product.id]?.[key] ?? fallback;
  }

  function setPricingValue(productId: string, key: string, value: string) {
    setPricingDrafts((current) => ({
      ...current,
      [productId]: { ...(current[productId] ?? {}), [key]: value },
    }));
  }

  async function saveProductPresentation(product: Product) {
    if (!supabase) return;
    const draft = pricingDrafts[product.id] ?? {};
    const supply = Number(product.supplier_supply_price);
    const shipping = Number(draft.shipping_cost ?? product.shipping_cost ?? 0);
    const customs = Number(draft.customs_cost ?? product.customs_cost ?? 0);
    const other = Number(draft.other_costs ?? product.other_costs ?? 0);
    const margin = Number(draft.wisal_margin ?? product.wisal_margin ?? 0);
    const storefrontName = (draft.storefront_name ?? product.storefront_name ?? product.name).trim();
    const storefrontDescription = (draft.storefront_description ?? product.storefront_description ?? "").trim();
    const storefrontImage = (draft.storefront_image_url ?? product.storefront_image_url ?? "").trim();
    if (![supply, shipping, customs, other, margin].every(Number.isFinite) ||
        supply <= 0 || [shipping, customs, other, margin].some((value) => value < 0) ||
        !storefrontName) {
      setMessage("راجع سعر التوريد والتكاليف والهامش واسم العرض؛ يجب أن تكون القيم صحيحة وغير سالبة.");
      return;
    }
    const customerPrice = Number((supply + shipping + customs + other + margin).toFixed(2));
    setBusyId(product.id);
    const { error } = await supabase.rpc("wisal_admin_save_product", {
      p_product_id: product.id,
      p_shipping_cost: shipping,
      p_customs_cost: customs,
      p_other_costs: other,
      p_wisal_margin: margin,
      p_storefront_name: storefrontName,
      p_storefront_description: storefrontDescription || null,
      p_storefront_image_url: storefrontImage || null,
    });
    setBusyId("");
    if (error) {
      setMessage("تعذر حفظ تسعير وعرض المنتج: " + error.message);
      return;
    }
    setProducts((current) => current.map((item) => item.id === product.id ? {
      ...item,
      shipping_cost: shipping,
      customs_cost: customs,
      other_costs: other,
      wisal_margin: margin,
      customer_price: customerPrice,
      storefront_name: storefrontName,
      storefront_description: storefrontDescription || null,
      storefront_image_url: storefrontImage || null,
    } : item));
    setMessage("تم حفظ سعر العرض وبيانات عرض وِصال. المنتج لا يُنشر إلا بقرار الإدارة.");
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAdmin(false);
    setSuppliers([]);
    setProducts([]);
    setMessage("تم تسجيل الخروج.");
  }

  if (!admin) {
    return (
      <main className="min-h-screen bg-[#f5f4ef] px-4 py-12 text-[#183b36]">
        <div className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-sm">
          <a href="/" className="text-sm font-bold text-[#28745d]">← العودة إلى وِصال</a>
          <p className="mt-6 text-sm font-bold text-[#28745d]">WISAL ADMIN</p>
          <h1 className="mt-2 text-2xl font-black">دخول إدارة وِصال</h1>
          <p className="mt-2 text-sm leading-7 text-[#71817a]">هذه الصفحة مخصصة لحساب المدير المعتمد فقط.</p>
          <form onSubmit={recoveryMode ? handleRecovery : handleLogin} className="mt-6 space-y-3">
            <label className="block text-sm font-bold">البريد الإلكتروني
              <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={recoveryMode} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal disabled:bg-[#f5f4ef]" />
            </label>
            {recoveryMode && <p className="text-sm leading-6 text-[#71817a]">أدخل كلمة المرور الجديدة لحساب المدير.</p>}
            <label className="block text-sm font-bold">{recoveryMode ? "كلمة المرور الجديدة" : "كلمة المرور"}
              <div className="mt-1 flex gap-2">
                <input type={showPassword ? "text" : "password"} required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
                <button type="button" onClick={() => setShowPassword((current) => !current)} className="shrink-0 rounded-xl border border-[#dce4de] px-3 py-2 text-sm font-bold text-[#28745d]" aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}>
                  {showPassword ? "إخفاء" : "إظهار"}
                </button>
              </div>
            </label>
            <button disabled={busyId === "login" || busyId === "recovery"} className="w-full rounded-xl bg-[#28745d] px-4 py-3 font-bold text-white disabled:opacity-60">{busyId === "login" ? "جارٍ الدخول..." : busyId === "recovery" ? "جارٍ حفظ كلمة المرور..." : recoveryMode ? "حفظ كلمة المرور الجديدة" : "تسجيل الدخول"}</button>
            {!recoveryMode && <button type="button" disabled={busyId === "reset"} onClick={() => void requestPasswordReset()} className="w-full py-2 text-sm font-bold text-[#28745d] underline">{busyId === "reset" ? "جارٍ إرسال الرابط..." : "نسيت كلمة المرور؟"}</button>}
            {recoveryMode && <button type="button" onClick={() => { setRecoveryMode(false); setPassword(""); setMessage(""); }} className="w-full py-2 text-sm font-bold text-[#28745d] underline">العودة إلى تسجيل الدخول</button>}
          </form>
          {message && <p role="status" className="mt-4 rounded-xl bg-[#fff3d9] p-3 text-sm leading-6">{message}</p>}
        </div>
      </main>
    );
  }

  const pendingCount = suppliers.filter((item) => item.status === "pending").length;
  const activeCount = products.filter((item) => item.is_active).length;

  return (
    <main className="min-h-screen bg-[#f5f4ef] px-4 py-8 text-[#183b36]">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <div><p className="text-sm font-bold text-[#28745d]">WISAL ADMIN</p><h1 className="mt-1 text-2xl font-black">لوحة إدارة وِصال</h1><p className="mt-1 text-sm text-[#71817a]">إدارة الموردين ومراجعة المنتجات.</p></div>
          <div className="flex gap-2"><a href="/admin/nearby" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">طلبات حولك</a><a href="/" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">الموقع</a><button onClick={signOut} className="rounded-xl bg-[#183b36] px-4 py-2 text-sm font-bold text-white">تسجيل الخروج</button></div>
        </header>

        <section className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-5"><p className="text-sm text-[#71817a]">إجمالي الموردين</p><p className="mt-2 text-3xl font-black">{suppliers.length}</p></div>
          <div className="rounded-2xl bg-white p-5"><p className="text-sm text-[#71817a]">طلبات تنتظر المراجعة</p><p className="mt-2 text-3xl font-black">{pendingCount}</p></div>
          <div className="rounded-2xl bg-white p-5"><p className="text-sm text-[#71817a]">منتجات منشورة</p><p className="mt-2 text-3xl font-black">{activeCount}</p></div>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black">طلبات الموردين</h2><p className="mt-1 text-sm text-[#71817a]">اعتماد المتاجر أو رفض الطلبات.</p></div><button onClick={() => void loadData()} className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">تحديث البيانات</button></div>
          {loading ? <p className="py-6 text-sm text-[#71817a]">جارٍ تحميل البيانات...</p> : suppliers.length === 0 ? <p className="mt-4 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">لا توجد طلبات موردين.</p> : <div className="mt-4 space-y-3">
            {suppliers.map((supplier) => <article key={supplier.id} className="rounded-xl border border-[#e6e9e4] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-black">{supplier.store_name}</h3><p className="mt-1 text-sm text-[#71817a]">{supplier.phone || "لا يوجد هاتف"}</p>{supplier.description && <p className="mt-2 text-sm leading-6 text-[#71817a]">{supplier.description}</p>}</div><span className="rounded-full bg-[#f5f1e8] px-3 py-1 text-xs font-bold">{supplier.status === "approved" ? "معتمد" : supplier.status === "rejected" ? "مرفوض" : "قيد المراجعة"}</span></div>
              <div className="mt-3 flex flex-wrap gap-2">
                {supplier.status !== "approved" && <button disabled={busyId === supplier.id} onClick={() => void changeSupplierStatus(supplier.id, "approved")} className="rounded-lg bg-[#28745d] px-3 py-2 text-sm font-bold text-white">اعتماد المورد</button>}
                {supplier.status !== "rejected" && <button disabled={busyId === supplier.id} onClick={() => void changeSupplierStatus(supplier.id, "rejected")} className="rounded-lg border border-[#e8c9c5] px-3 py-2 text-sm font-bold text-[#a33d36]">رفض الطلب</button>}
                {supplier.status !== "pending" && <button disabled={busyId === supplier.id} onClick={() => void changeSupplierStatus(supplier.id, "pending")} className="rounded-lg border border-[#dce4de] px-3 py-2 text-sm font-bold">إعادة للمراجعة</button>}
              </div>
            </article>)}
          </div>}
        </section>

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-xl font-black">مراجعة المنتجات</h2><p className="mt-1 text-sm text-[#71817a]">يمكن للمدير نشر المنتج أو إيقاف ظهوره في واجهة المتجر.</p>
          {products.length === 0 ? <p className="mt-4 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">لا توجد منتجات مسجلة.</p> : <div className="mt-4 space-y-4">{products.map((product) => <article key={product.id} className="rounded-xl border border-[#e6e9e4] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">{product.name}</h3><p className="mt-1 text-sm text-[#71817a]">سعر التوريد الداخلي: {Number(product.supplier_supply_price).toFixed(2)} · المخزون: {product.stock ?? 0}</p></div><span className="text-xs font-bold">{product.is_active ? "منشور" : "مسودة"}</span></div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-bold">عنوان المنتج لدى وِصال<input value={pricingValue(product,"storefront_name",product.storefront_name ?? product.name)} onChange={(e)=>setPricingValue(product.id,"storefront_name",e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 text-sm font-normal"/></label>
              <label className="text-xs font-bold">رابط صورة وِصال المعتمدة<input value={pricingValue(product,"storefront_image_url",product.storefront_image_url ?? "")} onChange={(e)=>setPricingValue(product.id,"storefront_image_url",e.target.value)} placeholder="رابط صورة العرض المعتمدة" className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 text-sm font-normal"/></label>
              <label className="text-xs font-bold sm:col-span-2">وصف وِصال التسويقي<textarea rows={2} value={pricingValue(product,"storefront_description",product.storefront_description ?? product.description ?? "")} onChange={(e)=>setPricingValue(product.id,"storefront_description",e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 text-sm font-normal"/></label>
              {([["shipping_cost","تكلفة الشحن",product.shipping_cost],["customs_cost","الجمارك",product.customs_cost],["other_costs","تكاليف أخرى",product.other_costs],["wisal_margin","هامش وِصال الداخلي",product.wisal_margin]] as const).map(([key,label,value])=><label key={key} className="text-xs font-bold">{label}<input type="number" min="0" step="0.01" value={pricingValue(product,key,String(value ?? 0))} onChange={(e)=>setPricingValue(product.id,key,e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 text-sm font-normal"/></label>)}
            </div>
            <p className="mt-3 text-sm font-bold text-[#28745d]">سعر العميل المحسوب: {(Number(product.supplier_supply_price)+Number(pricingValue(product,"shipping_cost",String(product.shipping_cost ?? 0)))+Number(pricingValue(product,"customs_cost",String(product.customs_cost ?? 0)))+Number(pricingValue(product,"other_costs",String(product.other_costs ?? 0)))+Number(pricingValue(product,"wisal_margin",String(product.wisal_margin ?? 0)))).toFixed(2)}</p>
            <div className="mt-3 flex flex-wrap gap-2"><button disabled={busyId===product.id} onClick={()=>void saveProductPresentation(product)} className="rounded-lg border border-[#dce4de] px-3 py-2 text-sm font-bold">حفظ التسعير والعرض</button><button disabled={busyId===product.id || (!product.customer_price && !product.is_active)} onClick={()=>void toggleProduct(product)} className="rounded-lg bg-[#28745d] px-3 py-2 text-sm font-bold text-white">{product.is_active ? "إيقاف النشر" : "نشر المنتج"}</button></div>
          </article>)}</div>}
        </section>

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-xl font-black">الجانب المالي</h2>
          <p className="mt-1 text-sm leading-6 text-[#71817a]">متابعة الطلبات والمدفوعات والعمولات والاستردادات ومستحقات الموردين. هذه المرحلة للعرض فقط.</p>
          <p role="status" className="mt-3 rounded-xl bg-[#f7f8f5] p-3 text-sm leading-6 text-[#64736c]">{financialMessage}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-[#f7f8f5] p-4"><p className="text-xs text-[#71817a]">طلبات مسجلة (آخر 10)</p><p className="mt-1 text-2xl font-black">{orders.length}</p></div>
            <div className="rounded-xl bg-[#f7f8f5] p-4"><p className="text-xs text-[#71817a]">سجلات مدفوعات (آخر 10)</p><p className="mt-1 text-2xl font-black">{payments.length}</p></div>
            <div className="rounded-xl bg-[#f7f8f5] p-4"><p className="text-xs text-[#71817a]">سجلات عمولات (آخر 10)</p><p className="mt-1 text-2xl font-black">{commissions.length}</p></div>
            <div className="rounded-xl bg-[#f7f8f5] p-4"><p className="text-xs text-[#71817a]">استردادات / تسويات</p><p className="mt-1 text-2xl font-black">{refunds.length} / {payouts.length}</p></div>
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div><h3 className="font-black">أحدث الطلبات</h3>{orders.length === 0 ? <p className="mt-2 text-sm text-[#87928c]">لا توجد طلبات ظاهرة.</p> : <div className="mt-2 space-y-2">{orders.map((order) => <div key={order.id} className="rounded-lg border border-[#e6e9e4] p-3 text-sm"><p className="font-bold">طلب #{order.id.slice(0, 8)} · {Number(order.total_amount).toFixed(2)} {order.currency ?? ""}</p><p className="mt-1 text-xs text-[#71817a]">حالة الطلب: {order.status ?? "—"} · حالة الدفع: {order.payment_status ?? "غير محددة"}</p>{order.recipient_name && <p className="mt-2 text-xs leading-6 text-[#52645f]">المستلم: {order.recipient_name} · {order.recipient_phone ?? ""}<br/>{order.shipping_city ?? ""}، {order.shipping_district ?? ""}، {order.shipping_address_line1 ?? ""} {order.shipping_address_line2 ?? ""} · {order.shipping_postal_code ?? ""}</p>}</div>)}</div>}</div>
            <div><h3 className="font-black">أحدث المدفوعات</h3>{payments.length === 0 ? <p className="mt-2 text-sm text-[#87928c]">لا توجد مدفوعات مسجلة.</p> : <div className="mt-2 space-y-2">{payments.map((payment) => <div key={payment.id} className="rounded-lg border border-[#e6e9e4] p-3 text-sm"><p className="font-bold">{Number(payment.amount).toFixed(2)} {payment.currency} · {payment.provider}</p><p className="mt-1 text-xs text-[#71817a]">الحالة: {payment.status}</p></div>)}</div>}</div>
            <div><h3 className="font-black">العمولات المسجلة</h3>{commissions.length === 0 ? <p className="mt-2 text-sm text-[#87928c]">لا توجد سجلات عمولات ظاهرة.</p> : <div className="mt-2 space-y-2">{commissions.map((item) => <div key={item.id} className="rounded-lg border border-[#e6e9e4] p-3 text-sm"><p className="font-bold">المبلغ: {item.commission_amount == null ? "غير محدد" : Number(item.commission_amount).toFixed(2)} · النسبة المسجلة: {item.commission_rate == null ? "غير محددة" : String(item.commission_rate) + "%"}</p><p className="mt-1 text-xs text-[#71817a]">الحالة: {item.status ?? "غير محددة"}</p></div>)}</div>}</div>
            <div><h3 className="font-black">الاستردادات وتسويات الموردين</h3>{refunds.length === 0 && payouts.length === 0 ? <p className="mt-2 text-sm text-[#87928c]">لا توجد سجلات استرداد أو تسوية.</p> : <div className="mt-2 space-y-2">{refunds.map((item) => <div key={item.id} className="rounded-lg border border-[#e6e9e4] p-3 text-sm"><p className="font-bold">استرداد: {Number(item.amount).toFixed(2)} {item.currency}</p><p className="mt-1 text-xs text-[#71817a]">الحالة: {item.status}</p></div>)}{payouts.map((item) => <div key={item.id} className="rounded-lg border border-[#e6e9e4] p-3 text-sm"><p className="font-bold">تسوية مورد: {Number(item.amount).toFixed(2)} {item.currency}</p><p className="mt-1 text-xs text-[#71817a]">الحالة: {item.status}</p></div>)}</div>}</div>
          </div>
          <p className="mt-4 text-xs leading-6 text-[#87928c]">لا تُحتسب عمولة تلقائيًا ولا تُعرض الطلبات غير المدفوعة كإيراد. لا يمكن تنفيذ دفع أو استرداد أو تحويل مستحقات من هذه الواجهة حتى بناء تكامل خادمي موثوق.</p>
        </section>

        {message && <p role="status" className="mt-5 rounded-xl bg-[#edf4f0] p-4 text-sm leading-7">{message}</p>}
        <p className="py-6 text-center text-xs text-[#87928c]">وِصال WISAL — لوحة إدارة داخلية</p>
      </div>
    </main>
  );
}
