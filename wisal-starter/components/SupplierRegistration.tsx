"use client";

import { FormEvent, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import SupplierDashboard from "./SupplierDashboard";

type SupplierRecord = { id: string; status: string; store_name: string };
const copy = {
  ar: {
    badge:"بوابة الموردين", heading:"ابدأ شراكتك مع وِصال",
    intro:"أنشئ حسابًا لمتجرك وأرسل بياناتك للمراجعة. اعتماد الإدارة مطلوب قبل إضافة المنتجات أو نشرها.",
    privacy:"نحافظ على حالة طلبك تحت إدارة وِصال، ولا يمكن تعديلها من حساب المورد.",
    signup:"تسجيل مورد جديد", login:"لدي حساب", email:"البريد الإلكتروني", password:"كلمة المرور",
    newPassword:"كلمة المرور الجديدة", show:"إظهار", hide:"إخفاء", store:"اسم المتجر",
    storeHint:"اسم المتجر أو النشاط", phone:"رقم الهاتف", phoneHint:"+966...",
    description:"وصف النشاط (اختياري)", descriptionHint:"ما المنتجات أو الخدمات التي يقدمها متجرك؟",
    create:"إنشاء حساب وإرسال الطلب", submitLogin:"تسجيل الدخول", savePassword:"حفظ كلمة المرور الجديدة",
    busy:"جارٍ المعالجة...", payment:"لا توجد مدفوعات أو عمليات شراء مفعّلة في هذه المرحلة.",
    noConfig:"لم تُضبط إعدادات Supabase في استضافة الموقع بعد. يرجى مراجعة إعدادات الربط.",
    required:"يرجى إدخال اسم المتجر ورقم الهاتف.", recoveryLength:"كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف.",
    recoverySuccess:"تم تحديث كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.",
    confirm:"تم إنشاء طلب الحساب. افتح بريدك الإلكتروني وأكّد عنوانك، ثم ارجع إلى هنا واختر «لدي حساب» لتسجيل الدخول وإكمال طلب المورد.",
    received:"تم استلام طلب متجرك. حالة الطلب: قيد المراجعة. لن تتمكن من نشر المنتجات قبل اعتماد الإدارة.",
    welcome:"مرحبًا بعودتك. حالة اعتماد متجرك: ",
    approved:"معتمد", rejected:"غير معتمد", pending:"قيد المراجعة",
    missing:"لم نعثر على طلب مورد مرتبط بهذا الحساب. أدخل اسم المتجر ورقم الهاتف لإكمال التسجيل.",
    recoveryPrompt:"اكتب كلمة المرور الجديدة لحسابك.", signout:"تم تسجيل الخروج بنجاح.",
    signoutError:"تعذر تسجيل الخروج: ", passwordError:"إخفاء كلمة المرور", showPassword:"إظهار كلمة المرور",
    forgot:"نسيت كلمة المرور؟", emailFirst:"اكتب بريدك الإلكتروني أولًا، ثم اضغط «نسيت كلمة المرور؟».",
    dbError:"إعدادات الاتصال بقاعدة البيانات غير مكتملة.",
    resetSent:"إذا كان البريد مسجلًا، فستصلك رسالة لإعادة تعيين كلمة المرور. افحص الوارد والرسائل غير المرغوب فيها.",
    backLogin:"العودة إلى تسجيل الدخول", error:"حدث خطأ غير متوقع.",
  },
  zh: {
    badge:"供应商入口", heading:"加入WISAL，开启合作",
    intro:"为您的店铺创建供应商账户并提交资料审核。通过WISAL管理团队审核后，方可添加商品或申请发布。",
    privacy:"您的店铺审核状态由WISAL管理团队维护，供应商账户不能自行修改。",
    signup:"注册新供应商", login:"已有账户", email:"电子邮箱", password:"密码",
    newPassword:"新密码", show:"显示", hide:"隐藏", store:"店铺名称",
    storeHint:"店铺或企业名称", phone:"联系电话", phoneHint:"+86…",
    description:"业务介绍（选填）", descriptionHint:"请介绍您的店铺经营哪些商品或服务。",
    create:"创建账户并提交申请", submitLogin:"登录", savePassword:"保存新密码",
    busy:"正在处理…", payment:"目前尚未开通付款或真实购物功能。",
    noConfig:"网站尚未完成Supabase连接配置，请联系WISAL技术支持。",
    required:"请输入店铺名称和联系电话。", recoveryLength:"新密码至少需要6个字符。",
    recoverySuccess:"密码已成功更新。现在可以登录。",
    confirm:"账户申请已创建。请查收电子邮件并验证邮箱，然后返回此页面，选择“已有账户”登录并完成供应商申请。",
    received:"已收到您的店铺申请。当前状态：审核中。管理团队批准前，您不能发布商品。",
    welcome:"欢迎回来。店铺审核状态：",
    approved:"已通过", rejected:"未通过", pending:"审核中",
    missing:"此账户尚未关联供应商申请。请输入店铺名称和联系电话以完成注册。",
    recoveryPrompt:"请设置账户的新密码。", signout:"已成功退出登录。",
    signoutError:"退出登录失败：", passwordError:"隐藏密码", showPassword:"显示密码",
    forgot:"忘记密码？", emailFirst:"请先输入电子邮箱，再点击“忘记密码？”。",
    dbError:"数据库连接配置不完整。",
    resetSent:"如果该邮箱已注册，您将收到密码重置邮件。请检查收件箱和垃圾邮件文件夹。",
    backLogin:"返回登录", error:"发生未知错误。",
  },
} as const;

export default function SupplierRegistration({ language = "ar" }: { language?: "ar" | "zh" }) {
  const t = copy[language];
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
      const { data: existing, error: readError } = await client.from("suppliers").select("id,status,store_name").eq("user_id", data.session.user.id).maybeSingle();
      if (!active) return;
      if (readError) setMessage(readError.message);
      else if (existing) setSupplier(existing as SupplierRecord);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("recovery"); setPassword(""); setMessage(t.recoveryPrompt);
      }
    });
    return () => subscription.unsubscribe();
  }, [t.recoveryPrompt]);

  async function loadOrCreateSupplier(userId: string, metadata?: Record<string, unknown>) {
    if (!supabase) throw new Error(t.dbError);
    const { data: existing, error: readError } = await supabase.from("suppliers").select("id,status,store_name").eq("user_id", userId).maybeSingle();
    if (readError) throw readError;
    if (existing) return existing as SupplierRecord;

    // Email confirmation may end the signup session before a supplier row can be
    // inserted. Recover the submitted business details from auth user metadata
    // after the supplier signs in, rather than losing the application.
    const submittedStoreName = storeName.trim() || (typeof metadata?.store_name === "string" ? metadata.store_name.trim() : "");
    const submittedPhone = phone.trim() || (typeof metadata?.phone === "string" ? metadata.phone.trim() : "");
    const submittedDescription = description.trim() || (typeof metadata?.description === "string" ? metadata.description.trim() : "");
    if (!submittedStoreName || !submittedPhone) throw new Error(t.missing);

    const { data: created, error: insertError } = await supabase.from("suppliers").insert({
      user_id: userId, store_name: submittedStoreName, phone: submittedPhone, description: submittedDescription,
    }).select("id,status,store_name").single();
    if (insertError) throw insertError;
    return created as SupplierRecord;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    if (!supabase) { setMessage(t.noConfig); return; }
    if (mode === "signup" && (!storeName.trim() || !phone.trim())) { setMessage(t.required); return; }
    if (mode === "recovery" && password.length < 6) { setMessage(t.recoveryLength); return; }
    setBusy(true);
    try {
      if (mode === "recovery") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setMode("login"); setPassword(""); setMessage(t.recoverySuccess); return;
      }
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: "https://wisal-marketplace.vercel.app/supplier", data: { role: "supplier", store_name: storeName.trim(), phone: phone.trim(), description: description.trim() } } });
        if (error) throw error;
        if (!data.session || !data.user) { setMessage(t.confirm); return; }
        const supplierRecord = await loadOrCreateSupplier(data.user.id, data.user.user_metadata as Record<string, unknown>);
        setSupplier(supplierRecord); setMessage(t.received);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        if (!data.user) throw new Error(t.error);
        const supplierRecord = await loadOrCreateSupplier(data.user.id, data.user.user_metadata as Record<string, unknown>);
        setSupplier(supplierRecord);
        const status = supplierRecord.status === "approved" ? t.approved : supplierRecord.status === "rejected" ? t.rejected : t.pending;
        setMessage(t.welcome + status);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.error);
    } finally { setBusy(false); }
  }

  return (
    <div dir={language === "zh" ? "ltr" : "rtl"} lang={language === "zh" ? "zh-CN" : "ar"} className="mt-7 grid gap-6 md:grid-cols-2 md:items-start">
      <div>
        <div className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-bold">{t.badge}</div>
        <h3 className="mt-3 text-2xl font-black">{t.heading}</h3>
        <p className="mt-2 text-sm leading-7 text-[#d1dfd9]">{t.intro}</p>
        <p className="mt-3 text-xs leading-6 text-[#d1dfd9]">{t.privacy}</p>
      </div>
      {supplier ? <SupplierDashboard supplier={supplier} language={language} onSignOut={async () => {
        if (!supabase) return;
        const { error } = await supabase.auth.signOut();
        if (error) { setMessage(t.signoutError + error.message); return; }
        setSupplier(null); setMode("login"); setMessage(t.signout);
      }} /> : <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-5 text-[#183b36] shadow-sm">
        <div className="mb-4 flex gap-2 rounded-xl bg-[#f3f5f2] p-1 text-sm font-bold">
          <button type="button" onClick={() => { setMode("signup"); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 ${mode === "signup" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>{t.signup}</button>
          <button type="button" onClick={() => { setMode("login"); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 ${mode === "login" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>{t.login}</button>
        </div>
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-email">{t.email}</label>
        <input id="supplier-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder="name@example.com" />
        <label className="mb-1 block text-sm font-bold" htmlFor="supplier-password">{mode === "recovery" ? t.newPassword : t.password}</label>
        <div className="relative mb-3">
          <input id="supplier-password" type={showPassword ? "text" : "password"} required minLength={6} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[#dce4de] px-3 py-3 pl-20 outline-none focus:border-[#28745d]" placeholder={language === "zh" ? "至少6个字符" : "ستة أحرف على الأقل"} />
          <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? t.hide : t.show} className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[#28745d]">{showPassword ? t.hide : t.show}</button>
        </div>
        {mode !== "recovery" && <>
          <label className="mb-1 block text-sm font-bold" htmlFor="supplier-store">{t.store}</label>
          <input id="supplier-store" required={mode === "signup"} value={storeName} onChange={(e) => setStoreName(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder={t.storeHint} />
          <label className="mb-1 block text-sm font-bold" htmlFor="supplier-phone">{t.phone}</label>
          <input id="supplier-phone" type="tel" required={mode === "signup"} value={phone} onChange={(e) => setPhone(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder={t.phoneHint} />
          {mode === "signup" && <>
            <label className="mb-1 block text-sm font-bold" htmlFor="supplier-description">{t.description}</label>
            <textarea id="supplier-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mb-3 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder={t.descriptionHint} />
          </>}
        </>}
        <button disabled={busy} type="submit" className="w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-60">{busy ? t.busy : mode === "signup" ? t.create : mode === "recovery" ? t.savePassword : t.submitLogin}</button>
        {mode === "login" && <button type="button" disabled={busy} onClick={async () => {
          setMessage("");
          if (!email.trim()) { setMessage(t.emailFirst); return; }
          if (!supabase) { setMessage(t.dbError); return; }
          setBusy(true);
          const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: "https://wisal-marketplace.vercel.app" });
          setBusy(false);
          setMessage(error ? error.message : t.resetSent);
        }} className="mt-3 text-sm font-bold text-[#28745d] underline">{t.forgot}</button>}
        {mode === "recovery" && <button type="button" onClick={() => { setMode("login"); setPassword(""); setMessage(""); }} className="mt-3 text-sm font-bold text-[#28745d] underline">{t.backLogin}</button>}
        {message && <p role="status" className="mt-4 rounded-xl bg-[#edf4f0] p-3 text-sm leading-7">{message}</p>}
        <p className="mt-3 text-xs leading-6 text-[#7b8982]">{t.payment}</p>
      </form>}
    </div>
  );
}
