"use client";

import { FormEvent, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import SupplierDashboard from "./SupplierDashboard";

type SupplierRecord = { id: string; status: string; store_name: string };

export default function SupplierRegistration({ language = "ar" }: { language?: "ar" | "zh" }) {
  const zh = language === "zh";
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
        setMessage(zh ? "请输入新密码。" : "اكتب كلمة المرور الجديدة لحسابك.");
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
      throw new Error(zh ? "未找到与此账户关联的供应商申请。请填写店铺名称和联系电话以完成注册。" : "لم نعثر على طلب مورد مرتبط بهذا الحساب. أدخل اسم المتجر ورقم الهاتف لإكمال التسجيل.");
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
      setMessage(zh ? "请填写店铺名称和联系电话。" : "يرجى إدخال اسم المتجر ورقم الهاتف.");
      return;
    }
    if (mode === "recovery" && password.length < 6) {
      setMessage(zh ? "新密码至少需要 6 个字符。" : "كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "recovery") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setMode("login");
        setPassword("");
        setMessage(zh ? "密码已成功更新。现在可以登录。" : "تم تحديث كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.");
        return;
      }
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: "https://wisal-marketplace.vercel.app", data: { role: "supplier" } } });
        if (error) throw error;
        if (!data.session || !data.user) {
          setMessage(zh ? "账户申请已创建。请查收邮件并验证邮箱，然后返回此处选择“已有账户”登录并完成供应商申请。" : "تم إنشاء طلب الحساب. افتح بريدك الإلكتروني وأكّد عنوانك، ثم ارجع إلى هنا واختر «لدي حساب» لتسجيل الدخول وإكمال طلب المورد.");
          return;
        }
        const supplierRecord = await loadOrCreateSupplier(data.user.id);
        setSupplier(supplierRecord);
        setMessage(zh ? `已收到店铺“${supplierRecord.store_name}”的申请。当前状态：审核中。获得平台批准前，您无法发布产品。` : `تم استلام طلب متجر «${supplierRecord.store_name}». حالة الطلب: قيد المراجعة. لن تتمكن من نشر المنتجات قبل اعتماد الإدارة.`);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        if (!data.user) throw new Error("تعذر التحقق من الحساب.");
        const supplierRecord = await loadOrCreateSupplier(data.user.id);
        setSupplier(supplierRecord);
        setMessage(zh ? `欢迎回来。店铺“${supplierRecord.store_name}” — 状态：${supplierRecord.status === "approved" ? "已批准" : supplierRecord.status === "rejected" ? "未获批准" : "审核中"}。` : `مرحبًا بعودتك. متجر «${supplierRecord.store_name}» — حالة الطلب: ${supplierRecord.status === "approved" ? "معتمد" : supplierRecord.status === "rejected" ? "غير معتمد" : "قيد المراجعة"}。`);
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
        <div className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-bold">{zh ? "供应商门户" : "بوابة الموردين"}</div>
        <h3 className="mt-3 text-2xl font-black">{zh ? "开启与 WISAL 的合作" : "ابدأ شراكتك مع وِصال"}</h3>
        <p className="mt-2 text-sm leading-7 text-[#d1dfd9]">{zh ? "创建您的供应商账户并提交资料审核。获得平台批准后，方可添加产品。" : "أنشئ حسابًا لمتجرك وأرسل بياناتك للمراجعة. اعتماد الإدارة مطلوب قبل إضافة المنتجات أو نشرها."}</p>
        <p className="mt-3 text-xs leading-6 text-[#d1dfd9]">{zh ? "您的申请状态由 WISAL 管理，供应商账户无法自行更改审核状态。" : "نحافظ على حالة طلبك تحت إدارة وِصال، ولا يمكن تعديلها من حساب المورد."}</p>
      </div>
      {supplier ? <SupplierDashboard supplier={supplier} language={language} onSignOut={async () => {
        if (!supabase) return;
        const { error } = await supabase.auth.signOut();
        if (error) { setMessage("تعذر تسجيل الخروج: " + error.message); return; }
        setSupplier(null);
        setMode("login");
        setMessage("تم تسجيل الخروج بنجاح.");
      }} /> : <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-5 text-[#183b36] shadow-sm">
        <div className="mb-4 flex gap-2 rounded-xl bg-[#f3f5f2] p-1 text-sm font-bold">
          <button type="button" onClick={() => { setMode("signup"); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 ${mode === "signup" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>{zh ? "注册新供应商" : "تسجيل مورد جديد"}</button>
          <button type="button" onClick={() => { setMode("login"); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 ${mode === "login" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>{zh ? "已有账户" : "لدي حساب"}</button>
        </div>
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-email">{zh ? "电子邮箱" : "البريد الإلكتروني"}</label>
        <input id="supplier-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder="name@example.com" />
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-password">{mode === "recovery" ? (zh ? "新密码" : "كلمة المرور الجديدة") : (zh ? "密码" : "كلمة المرور")}</label>
        <div className="relative mb-3">
          <input id="supplier-password" type={showPassword ? "text" : "password"} required minLength={6} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[#dce4de] px-3 py-3 pl-20 outline-none focus:border-[#28745d]" placeholder={zh ? "至少六个字符" : "ستة أحرف على الأقل"} />
          <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? (zh ? "隐藏密码" : "إخفاء كلمة المرور") : (zh ? "显示密码" : "إظهار كلمة المرور")} className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[#28745d]">{showPassword ? (zh ? "隐藏" : "إخفاء") : (zh ? "显示" : "إظهار")}</button>
        </div>
        {mode !== "recovery" && <>
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-store">{zh ? "店铺名称" : "اسم المتجر"} {mode === "login" ? (zh ? "（如需完成注册）" : "(إذا كنت تكمل التسجيل)") : ""}</label>
        <input id="supplier-store" required={mode === "signup"} value={storeName} onChange={(e) => setStoreName(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder={zh ? "店铺或企业名称" : "اسم المتجر أو النشاط"} />
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-phone">{zh ? "联系电话" : "رقم الهاتف"} {mode === "login" ? (zh ? "（如需完成注册）" : "(إذا كنت تكمل التسجيل)") : ""}</label>
        <input id="supplier-phone" type="tel" required={mode === "signup"} value={phone} onChange={(e) => setPhone(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder="+966..." />
        {mode === "signup" && <>
          <label className="mb-1 block text-sm font-bold" htmlFor="supplier-description">{zh ? "业务介绍（选填）" : "وصف النشاط (اختياري)"}</label>
          <textarea id="supplier-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder={zh ? "请介绍您的店铺所提供的产品或服务" : "ما المنتجات أو الخدمات التي يقدمها متجرك؟"} />
        </>}
        </>}
        <button disabled={busy} type="submit" className="w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-60">{busy ? (zh ? "处理中..." : "جارٍ المعالجة...") : mode === "signup" ? (zh ? "创建账户并提交申请" : "إنشاء حساب وإرسال الطلب") : mode === "recovery" ? (zh ? "保存新密码" : "حفظ كلمة المرور الجديدة") : (zh ? "登录" : "تسجيل الدخول")}</button>
        {mode === "login" && <button type="button" disabled={busy} onClick={async () => {
          setMessage("");
          if (!email.trim()) {
            setMessage(zh ? "请先输入电子邮箱，然后点击“忘记密码？”。" : "اكتب بريدك الإلكتروني أولًا، ثم اضغط «نسيت كلمة المرور؟».");
            return;
          }
          if (!supabase) {
            setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
            return;
          }
          setBusy(true);
          const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: "https://wisal-marketplace.vercel.app" });
          setBusy(false);
          setMessage(error ? error.message : zh ? "如果该邮箱已注册，您将收到密码重置邮件。请检查收件箱和垃圾邮件。" : "إذا كان البريد مسجلًا، فستصلك رسالة لإعادة تعيين كلمة المرور. افحص الوارد والرسائل غير المرغوب فيها.");
        }} className="mt-3 text-sm font-bold text-[#28745d] underline">{zh ? "忘记密码？" : "نسيت كلمة المرور؟"}</button>}
        {mode === "recovery" && <button type="button" onClick={() => { setMode("login"); setPassword(""); setMessage(""); }} className="mt-3 text-sm font-bold text-[#28745d] underline">{zh ? "返回登录" : "العودة إلى تسجيل الدخول"}</button>}
        {message && <p role="status" className="mt-4 rounded-xl bg-[#edf4f0] p-3 text-sm leading-7">{message}</p>}
        <p className="mt-3 text-xs leading-6 text-[#7b8982]">{zh ? "目前尚未开放在线支付或购物功能。" : "لا توجد مدفوعات أو عمليات شراء مفعّلة في هذه المرحلة."}</p>
      </form>}
    </div>
  );
}
