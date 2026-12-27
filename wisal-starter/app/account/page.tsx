"use client";

import { FormEvent, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function CustomerAccountPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage("خدمة الحسابات غير متصلة حاليًا. حاول مرة أخرى لاحقًا.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: "https://wisal-marketplace.vercel.app/orders",
            data: { role: "customer" },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage("تم إنشاء الحساب. يرجى تأكيد بريدك الإلكتروني، ثم العودة لتسجيل الدخول ومتابعة طلباتك.");
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }
      window.location.assign("/orders");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر إكمال العملية. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f4ef] px-4 py-10 text-[#183b36]">
      <div className="mx-auto max-w-md">
        <a href="/" className="text-sm font-bold text-[#28745d]">← العودة إلى وِصال</a>
        <section className="mt-7 rounded-3xl bg-white p-6 shadow-sm">
          <p className="text-sm font-bold text-[#28745d]">WISAL • حساب العميل</p>
          <h1 className="mt-2 text-2xl font-black">{mode === "login" ? "مرحبًا بعودتك" : "أنشئ حسابك في وِصال"}</h1>
          <p className="mt-3 text-sm leading-7 text-[#71817a]">
            استخدم حسابك لمتابعة تحديثات طلباتك الخاصة من وِصال.
          </p>
          <div className="mt-5 flex rounded-xl bg-[#f3f5f2] p-1 text-sm font-bold">
            <button type="button" onClick={() => { setMode("login"); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 ${mode === "login" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>تسجيل الدخول</button>
            <button type="button" onClick={() => { setMode("signup"); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 ${mode === "signup" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>حساب جديد</button>
          </div>
          <form onSubmit={submit} className="mt-5">
            <label htmlFor="customer-email" className="mb-1 block text-sm font-bold">البريد الإلكتروني</label>
            <input id="customer-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mb-4 w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder="name@example.com" />
            <label htmlFor="customer-password" className="mb-1 block text-sm font-bold">كلمة المرور</label>
            <input id="customer-password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[#dce4de] px-3 py-3 outline-none focus:border-[#28745d]" placeholder="ستة أحرف على الأقل" />
            <button type="submit" disabled={busy} className="mt-5 w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-60">
              {busy ? "جارٍ المعالجة..." : mode === "login" ? "دخول ومتابعة الطلبات" : "إنشاء حساب عميل"}
            </button>
          </form>
          {message && <p role="status" className="mt-4 rounded-xl bg-[#edf4f0] p-3 text-sm leading-7">{message}</p>}
          <p className="mt-4 text-xs leading-6 text-[#87928c]">لا توجد مشتريات أو مدفوعات حقيقية مفعّلة في هذه النسخة.</p>
        </section>
      </div>
    </main>
  );
}
