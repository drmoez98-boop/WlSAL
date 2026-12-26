"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function AccountPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage("خدمة الحسابات غير متصلة حاليًا. حاول لاحقًا.");
      return;
    }
    if (password.length < 8) {
      setMessage("يجب ألا تقل كلمة المرور عن 8 أحرف.");
      return;
    }
    setBusy(true);
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/account` },
      });
      setBusy(false);
      if (error) {
        setMessage("تعذر إنشاء الحساب: " + error.message);
        return;
      }
      if (data.session) {
        router.replace("/checkout");
        return;
      }
      setMessage("تم إنشاء الحساب. افتح رسالة تأكيد البريد الإلكتروني، ثم ارجع لتسجيل الدخول وإتمام الطلب.");
      setMode("login");
      setPassword("");
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      setBusy(false);
      setMessage("تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.");
      return;
    }
    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    if (profileError || profile?.role !== "customer") {
      await supabase.auth.signOut();
      setBusy(false);
      setMessage("هذا المسار مخصص لحسابات العملاء. حساب المورد أو الإدارة لا يستخدم لإتمام الشراء.");
      return;
    }
    setBusy(false);
    router.replace("/checkout");
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f4ef] px-4 py-12 text-[#183b36]">
      <div className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-sm md:p-8">
        <a href="/" className="text-sm font-bold text-[#28745d]">← العودة إلى وِصال</a>
        <p className="mt-7 text-sm font-bold text-[#28745d]">WISAL ACCOUNT</p>
        <h1 className="mt-2 text-2xl font-black">{mode === "login" ? "دخول العميل" : "إنشاء حساب عميل"}</h1>
        <p className="mt-2 text-sm leading-7 text-[#71817a]">أنشئ حسابًا لإتمام طلباتك ومتابعتها من وِصال.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-bold">البريد الإلكتروني
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
          </label>
          <label className="block text-sm font-bold">كلمة المرور
            <input type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
          </label>
          <button disabled={busy} className="w-full rounded-xl bg-[#28745d] px-4 py-3 font-bold text-white disabled:opacity-60">
            {busy ? "جارٍ التنفيذ..." : mode === "login" ? "تسجيل الدخول" : "إنشاء الحساب"}
          </button>
        </form>
        <button type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); }} className="mt-4 w-full py-2 text-sm font-bold text-[#28745d] underline">
          {mode === "login" ? "ليس لديك حساب؟ أنشئ حسابًا جديدًا" : "لديك حساب بالفعل؟ سجل الدخول"}
        </button>
        {message && <p role="status" className="mt-4 rounded-xl bg-[#fff3d9] p-3 text-sm leading-7 text-[#795b20]">{message}</p>}
      </div>
    </main>
  );
}
