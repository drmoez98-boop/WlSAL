"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import AdminProductPricing from "./AdminProductPricing";
import LocalRequestsAdmin from "./LocalRequestsAdmin";
import OrdersPanel from "./OrdersPanel";
import AdminFinancePanel from "./AdminFinancePanel";

type Supplier = {
  id: string;
  user_id: string;
  store_name: string;
  business_type: "marketplace_supplier" | "restaurant" | "cafe" | "grocery";
  city: string | null;
  country: string | null;
  phone: string | null;
  description: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string | null;
};
async function callAdminProductsApi(method: "GET" | "PATCH", payload?: Record<string, unknown>) {
  if (!supabase) throw new Error("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) throw new Error("انتهت جلسة الإدارة. سجّل الدخول مرة أخرى.");
  const response = await fetch("/api/admin/products", {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(payload ? { "Content-Type": "application/json" } : {}),
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  const result = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof result.error === "string" ? result.error : "تعذر تنفيذ عملية الإدارة.");
  }
  return result;
}

type Product = {
  id: string;
  supplier_id: string;
  name: string;
  description: string | null;
  price: number;
  supplier_supply_price: number;
  shipping_cost: number;
  customs_cost: number;
  other_costs: number;
  wisal_margin: number;
  customer_price: number | null;
  storefront_name: string | null;
  storefront_description: string | null;
  storefront_image_url: string | null;
  draft_image_path: string | null;
  draft_image_preview_url?: string | null;
  stock: number | null;
  is_active: boolean | null;
  created_at: string | null;
};

export default function AdminDashboard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [partnerTypeFilter, setPartnerTypeFilter] = useState("all");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");

  const loadData = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    setLoading(true);
    try {
      const result = await callAdminProductsApi("GET");
      setSuppliers((Array.isArray(result.suppliers) ? result.suppliers : []) as Supplier[]);
      const listedProducts = (Array.isArray(result.products) ? result.products : []) as Product[];
      const productsWithPreviews = await Promise.all(listedProducts.map(async (product) => {
        if (!product.draft_image_path) return { ...product, draft_image_preview_url: null };
        const { data: preview } = await client.storage
          .from("product-drafts")
          .createSignedUrl(product.draft_image_path, 300);
        return { ...product, draft_image_preview_url: preview?.signedUrl ?? null };
      }));
      setProducts(productsWithPreviews);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر تحميل بيانات الإدارة.");
    } finally {
      setLoading(false);
    }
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
    // Session verification updates component state after the auth request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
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
    if (admin) {
      // Data loading updates state after its Supabase requests resolve.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadData();
    }
  }, [admin, loadData]);

  async function handleRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
      return;
    }
    if (password.length < 8) {
      setMessage("كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.");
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
      redirectTo: `${window.location.origin}/auth/callback?next=/admin`,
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
    router.replace("/admin/dashboard");
  }

  async function changeSupplierStatus(id: string, status: Supplier["status"]) {
    if (!supabase) return;
    setBusyId(id);
    try {
      await callAdminProductsApi("PATCH", { action: "supplier_status", supplierId: id, status });
    } catch (error) {
      setBusyId("");
      setMessage("تعذر تحديث حالة المورد: " + (error instanceof Error ? error.message : "خطأ غير متوقع."));
      return;
    }
    setBusyId("");
    setSuppliers((current) => current.map((item) => item.id === id ? { ...item, status } : item));
    setMessage(status === "approved" ? "تم اعتماد المورد." : status === "rejected" ? "تم رفض طلب المورد." : "أعيد الطلب إلى المراجعة.");
  }

  async function toggleProduct(product: Product) {
    if (!supabase) return;
    setBusyId(product.id);
    const next = !product.is_active;
    try {
      await callAdminProductsApi("PATCH", { action: "product_active", productId: product.id, isActive: next });
    } catch (error) {
      setBusyId("");
      setMessage("تعذر تحديث المنتج: " + (error instanceof Error ? error.message : "خطأ غير متوقع."));
      return;
    }
    setBusyId("");
    setProducts((current) => current.map((item) => item.id === product.id ? { ...item, is_active: next } : item));
    setMessage(next ? "تم نشر المنتج." : "تم إيقاف نشر المنتج.");
  }

  async function publishProductImage(product: Product) {
    if (!supabase || !product.draft_image_path) return;
    setBusyId(product.id);
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (sessionError || !accessToken) {
      setBusyId("");
      setMessage("انتهت جلسة الإدارة. سجّل الدخول مرة أخرى.");
      return;
    }
    try {
      const response = await fetch("/api/admin/products/image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + accessToken,
        },
        body: JSON.stringify({ productId: product.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(typeof result.error === "string" ? result.error : "تعذر اعتماد الصورة.");
        return;
      }
      setProducts((current) => current.map((item) => item.id === product.id
        ? { ...item, storefront_image_url: result.imageUrl, draft_image_path: null }
        : item));
      setMessage("تم اعتماد الصورة ونشرها. المنتج نفسه ما زال خاضعًا لمراجعة النشر.");
    } catch {
      setMessage("تعذر الاتصال بخدمة اعتماد الصور.");
    } finally {
      setBusyId("");
    }
  }

  async function saveProductPricing(product: Product, values: {
    shipping_cost: number;
    customs_cost: number;
    other_costs: number;
    wisal_margin: number;
    storefront_name: string;
    storefront_description: string;
    storefront_image_url: string;
  }) {
    if (!supabase) return;
    setBusyId(product.id);
    try {
      await callAdminProductsApi("PATCH", {
        action: "product_pricing",
        productId: product.id,
        shippingCost: values.shipping_cost,
        customsCost: values.customs_cost,
        otherCosts: values.other_costs,
        wisalMargin: values.wisal_margin,
        storefrontName: values.storefront_name,
        storefrontDescription: values.storefront_description,
        storefrontImageUrl: values.storefront_image_url,
      });
    } catch (error) {
      setBusyId("");
      setMessage("تعذر حفظ تسعير المنتج: " + (error instanceof Error ? error.message : "خطأ غير متوقع."));
      return;
    }
    setBusyId("");
    const customerPrice = Math.round((Number(product.supplier_supply_price) + values.shipping_cost + values.customs_cost + values.other_costs + values.wisal_margin) * 100) / 100;
    setProducts((current) => current.map((item) => item.id === product.id ? {
      ...item,
      ...values,
      customer_price: customerPrice,
    } : item));
    setMessage("تم حفظ تكاليف المنتج وسعر عرضه للعميل.");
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
          <Link href="/" className="text-sm font-bold text-[#28745d]">← العودة إلى وِصال</Link>
          <p className="mt-6 text-sm font-bold text-[#28745d]">WISAL ADMIN</p>
          <h1 className="mt-2 text-2xl font-black">دخول إدارة وِصال</h1>
          <p className="mt-2 text-sm leading-7 text-[#71817a]">هذه الصفحة مخصصة لحساب المدير المعتمد فقط. يجب أن يكون دور الحساب admin في قاعدة البيانات؛ إنشاء حساب مورد أو امتلاك البريد وحده لا يمنح صلاحية الإدارة.</p>
          <form onSubmit={recoveryMode ? handleRecovery : handleLogin} className="mt-6 space-y-3">
            <label className="block text-sm font-bold">البريد الإلكتروني
              <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={recoveryMode} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal disabled:bg-[#f5f4ef]" />
            </label>
            {recoveryMode && <p className="text-sm leading-6 text-[#71817a]">أدخل كلمة المرور الجديدة لحساب المدير.</p>}
            <label className="block text-sm font-bold">{recoveryMode ? "كلمة المرور الجديدة" : "كلمة المرور"}
              <div className="mt-1 flex gap-2">
                <input type={showPassword ? "text" : "password"} required minLength={recoveryMode ? 8 : 1} value={password} onChange={(event) => setPassword(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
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
  const visibleSuppliers = partnerTypeFilter === "all" ? suppliers : suppliers.filter((item) => item.business_type === partnerTypeFilter);
  const partnerTypeName = (type: Supplier["business_type"]) => ({ marketplace_supplier: "مورد منتجات", restaurant: "مطعم ووجبات", cafe: "نشاط سابق غير متاح", grocery: "بقالة (سجل سابق)" })[type] ?? "مورد منتجات";
  const activeCount = products.filter((item) => item.is_active).length;

  return (
    <main className="min-h-screen bg-[#f5f4ef] px-4 py-8 text-[#183b36]">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <div><p className="text-sm font-bold text-[#28745d]">WISAL ADMIN</p><h1 className="mt-1 text-2xl font-black">لوحة إدارة وِصال</h1><p className="mt-1 text-sm text-[#71817a]">إدارة الموردين والمنتجات ومراجعة النشر.</p></div>
          <div className="flex gap-2"><Link href="/" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">الموقع</Link><button onClick={signOut} className="rounded-xl bg-[#183b36] px-4 py-2 text-sm font-bold text-white">تسجيل الخروج</button></div>
        </header>

        <section className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-5"><p className="text-sm text-[#71817a]">إجمالي الموردين</p><p className="mt-2 text-3xl font-black">{suppliers.length}</p></div>
          <div className="rounded-2xl bg-white p-5"><p className="text-sm text-[#71817a]">طلبات تنتظر المراجعة</p><p className="mt-2 text-3xl font-black">{pendingCount}</p></div>
          <div className="rounded-2xl bg-white p-5"><p className="text-sm text-[#71817a]">منتجات منشورة</p><p className="mt-2 text-3xl font-black">{activeCount}</p></div>
        </section>

        <AdminFinancePanel />

        <OrdersPanel mode="admin" />

        <LocalRequestsAdmin />

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black">طلبات الشركاء</h2><p className="mt-1 text-sm text-[#71817a]">مراجعة واعتماد المطاعم والبقالات وموردي المنتجات.</p></div><div className="flex flex-wrap gap-2"><select aria-label="تصفية حسب نوع النشاط" value={partnerTypeFilter} onChange={(e) => setPartnerTypeFilter(e.target.value)} className="rounded-xl border border-[#dce4de] bg-white px-3 py-2 text-sm"><option value="all">كل الأنشطة</option><option value="restaurant">المطاعم والوجبات</option><option value="grocery">البقالة</option><option value="marketplace_supplier">موردو المنتجات</option></select><button onClick={() => void loadData()} className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">تحديث البيانات</button></div></div>
          {loading ? <p className="py-6 text-sm text-[#71817a]">جارٍ تحميل البيانات...</p> : visibleSuppliers.length === 0 ? <p className="mt-4 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">لا توجد طلبات ضمن هذا النشاط.</p> : <div className="mt-4 space-y-3">
            {visibleSuppliers.map((supplier) => <article key={supplier.id} className="rounded-xl border border-[#e6e9e4] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-black">{supplier.store_name}</h3><span className="mt-2 inline-flex rounded-full bg-[#edf4f0] px-3 py-1 text-xs font-bold text-[#28634f]">{partnerTypeName(supplier.business_type)}</span><p className="mt-1 text-sm text-[#71817a]">{[supplier.city, supplier.country].filter(Boolean).join("، ") || "لم تُحدد المدينة والدولة"} · {supplier.phone || "لا يوجد هاتف"}</p>{supplier.description && <p className="mt-2 text-sm leading-6 text-[#71817a]">{supplier.description}</p>}</div><span className="rounded-full bg-[#f5f1e8] px-3 py-1 text-xs font-bold">{supplier.status === "approved" ? "معتمد" : supplier.status === "rejected" ? "مرفوض" : "قيد المراجعة"}</span></div>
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
          {products.length === 0 ? <p className="mt-4 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">لا توجد منتجات مسجلة.</p> : <div className="mt-4 space-y-3">{products.map((product) => <AdminProductPricing
              key={product.id}
              product={product}
              busy={busyId === product.id}
              onSave={(values) => saveProductPricing(product, values)}
              onToggle={() => toggleProduct(product)}
              onPublishImage={() => publishProductImage(product)}
            />)}</div>}
        </section>

        {message && <p role="status" className="mt-5 rounded-xl bg-[#edf4f0] p-4 text-sm leading-7">{message}</p>}
        <p className="py-6 text-center text-xs text-[#87928c]">وِصال WISAL — لوحة إدارة داخلية</p>
      </div>
    </main>
  );
}
