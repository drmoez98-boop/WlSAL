"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import SupplierDashboard from "./SupplierDashboard";

type SupplierRecord = { id: string; status: string; store_name: string };

export default function SupplierRegistration() {
  const router = useRouter();
  const [mode, setMode] = useState<"signup" | "login" | "recovery">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [supplier, setSupplier] = useState<SupplierRecord | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    client.auth.getSession().then(async ({ data, error }) => {
      if (!active || error || !data.session?.user) return;
      const { data: existing, error: readError } = await client
        .from("suppliers")
        .select("id,status,store_name")
        .eq("user_id", data.session.user.id)
        .maybeSingle();
      if (!active) return;
      if (readError) {
        setMessage("تعذر تحميل بيانات المتجر: " + readError.message);
      } else if (existing) {
        setSupplier(existing as SupplierRecord);
        router.replace("/supplier/dashboard");
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("recovery");
        setPassword("");
        setMessage("اكتب كلمة المرور الجديدة لحسابك.");
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  async function loadOrCreateSupplier(userId: string) {
    if (!supabase) throw new Error("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
    const { data: existing, error: readError } = await supabase
      .from("suppliers")
      .select("id,status,store_name")
      .eq("user_id", userId)
      .maybeSingle();
    if (readError) throw readError;
    if (existing) return existing as SupplierRecord;
    if (!storeName.trim() || !phone.trim()) {
      throw new Error("لم نعثر على طلب مورد مرتبط بهذا الحساب. أدخل اسم المتجر ورقم الهاتف لإكمال التسجيل.");
    }

    const { data: created, error: insertError } = await supabase
      .from("suppliers")
      .insert({
        user_id: userId,
        store_name: storeName.trim(),
        phone: phone.trim(),
        description: description.trim(),
      })
      .select("id,status,store_name")
      .single();
    if (insertError) throw insertError;
    return created as SupplierRecord;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage("لم تُضبط إعدادات Supabase في استضافة الموقع بعد. يرجى مراجعة إعدادات الربط.");
      return;
    }
    if (mode === "signup" && (!storeName.trim() || !phone.trim())) {
      setMessage("يرجى إدخال اسم المتجر ورقم الهاتف.");
      return;
    }
    if (mode === "recovery" && password.length < 6) {
      setMessage("كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "recovery") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setMode("login");
        setPassword("");
        setMessage("تم تحديث كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.");
        return;
      }
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: "https://wisal-marketplace.vercel.app/auth/callback?next=/supplier", data: { role: "supplier" } } });
        if (error) throw error;
        if (!data.session || !data.user) {
          setMessage("تم إنشاء طلب الحساب. افتح بريدك الإلكتروني وأكّد عنوانك، ثم ارجع إلى هنا واختر «لدي حساب» لتسجيل الدخول وإكمال طلب المورد.");
          return;
        }
        const supplierRecord = await loadOrCreateSupplier(data.user.id);
        setSupplier(supplierRecord);
        router.push("/supplier/dashboard");
        setMessage(`تم استلام طلب متجر «${supplierRecord.store_name}». حالة الطلب: قيد المراجعة. لن تتمكن من نشر المنتجات قبل اعتماد الإدارة.`);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        if (!data.user) throw new Error("تعذر التحقق من الحساب.");
        const supplierRecord = await loadOrCreateSupplier(data.user.id);
        setSupplier(supplierRecord);
        router.push("/supplier/dashboard");
        setMessage(`مرحبًا بعودتك. متجر «${supplierRecord.store_name}» — حالة الطلب: ${supplierRecord.status === "approved" ? "معتمد" : supplierRecord.status === "rejected" ? "غير معتمد" : "قيد المراجعة"}.`);
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "حدث خطأ غير متوقع.";
      setMessage(detail);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-7 grid gap-6 md:grid-cols-2 md:items-start">
      <div>
        <div className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-bold">بوابة الموردين</div>
        <h3 className="mt-3 text-2xl font-black">ابدأ شراكتك مع وِصال</h3>
        <p className="mt-2 text-sm leading-7 text-[#d1dfd9]">أنشئ حسابًا لمتجرك وأرسل بياناتك للمراجعة. اعتماد الإدارة مطلوب قبل إضافة المنتجات أو نشرها.</p>
        <p className="mt-3 text-xs leading-6 text-[#d1dfd9]">نحافظ على حالة طلبك تحت إدارة وِصال، ولا يمكن تعديلها من حساب المورد.</p>
      </div>
      {supplier ? <SupplierDashboard supplier={supplier} onSignOut={async () => {
        if (!supabase) return;
        const { error } = await supabase.auth.signOut();
        if (error) { setMessage("تعذر تسجيل الخروج: " + error.message); return; }
        setSupplier(null);
        setMode("login");
        setMessage("تم تسجيل الخروج بنجاح.");
      }} /> : <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-5 text-[#183b36] shadow-sm">
        <div className="mb-4 flex gap-2 rounded-xl bg-[#f3f5f2] p-1 text-sm font-bold">
          <button type="button" onClick={() => { setMode("signup"); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 ${mode === "signup" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>تسجيل مورد جديد</button>
          <button type="button" onClick={() => { setMode("login"); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 ${mode === "login" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>لدي حساب</button>
        </div>
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-email">البريد الإلكتروني</label>
        <input id="supplier-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder="name@example.com" />
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-password">{mode === "recovery" ? "كلمة المرور الجديدة" : "كلمة المرور"}</label>
        <div className="relative mb-3">
          <input id="supplier-password" type={showPassword ? "text" : "password"} required minLength={6} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[#dce4de] px-3 py-3 pl-20 outline-none focus:border-[#28745d]" placeholder="ستة أحرف على الأقل" />
          <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[#28745d]">{showPassword ? "إخفاء" : "إظهار"}</button>
        </div>
        {mode !== "recovery" && <>
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-store">اسم المتجر {mode === "login" ? "(إذا كنت تكمل التسجيل)" : ""}</label>
        <input id="supplier-store" required={mode === "signup"} value={storeName} onChange={(e) => setStoreName(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder="اسم المتجر أو النشاط" />
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-phone">رقم الهاتف {mode === "login" ? "(إذا كنت تكمل التسجيل)" : ""}</label>
        <input id="supplier-phone" type="tel" required={mode === "signup"} value={phone} onChange={(e) => setPhone(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder="+966..." />
        {mode === "signup" && <>
          <label className="mb-1 block text-sm font-bold" htmlFor="supplier-description">وصف النشاط (اختياري)</label>
          <textarea id="supplier-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder="ما المنتجات أو الخدمات التي يقدمها متجرك؟" />
        </>}
        </>}
        <button disabled={busy} type="submit" className="w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-60">{busy ? "جارٍ المعالجة..." : mode === "signup" ? "إنشاء حساب وإرسال الطلب" : mode === "recovery" ? "حفظ كلمة المرور الجديدة" : "تسجيل الدخول"}</button>
        {mode === "login" && <button type="button" disabled={busy} onClick={async () => {
          setMessage("");
          if (!email.trim()) {
            setMessage("اكتب بريدك الإلكتروني أولًا، ثم اضغط «نسيت كلمة المرور؟».");
            return;
          }
          if (!supabase) {
            setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
            return;
          }
          setBusy(true);
          const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: "https://wisal-marketplace.vercel.app/auth/callback?next=/supplier" });
          setBusy(false);
          setMessage(error ? error.message : "إذا كان البريد مسجلًا، فستصلك رسالة لإعادة تعيين كلمة المرور. افحص الوارد والرسائل غير المرغوب فيها.");
        }} className="mt-3 text-sm font-bold text-[#28745d] underline">نسيت كلمة المرور؟</button>}
        {mode === "recovery" && <button type="button" onClick={() => { setMode("login"); setPassword(""); setMessage(""); }} className="mt-3 text-sm font-bold text-[#28745d] underline">العودة إلى تسجيل الدخول</button>}
        {message && <p role="status" className="mt-4 rounded-xl bg-[#edf4f0] p-3 text-sm leading-7">{message}</p>}
        <p className="mt-3 text-xs leading-6 text-[#7b8982]">لا توجد مدفوعات أو عمليات شراء مفعّلة في هذه المرحلة.</p>
      </form>}
    </div>
  );
}
